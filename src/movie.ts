import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { shapes, type Core, type jobView } from "./core.js";

export const movieShape = {
  project: z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9][A-Za-z0-9 _-]*$/).describe("Local folder name, for example Night Train."),
  seconds: z.number().int().min(3).describe("Target length. Write enough shots for 3 to 10 seconds each."),
  aspect_ratio: z.enum(["9:16","16:9"]).default("16:9"),
  resolution: z.enum(["360p","720p"]).default("720p"),
  lead: z.string().trim().min(1).max(80).optional().describe("Optional returning lead. Supply portrait with lead."),
  portrait: z.string().trim().min(1).optional().describe("Approved local portrait path or asset:<title> in this Flow project."),
  look: z.string().trim().max(450).optional().describe("Shared wardrobe, voice, location and lighting notes."),
  shots: z.array(z.object({
    action: z.string().trim().min(1).max(1600).describe("One concrete shot with framing, action and camera motion."),
    dialogue: z.string().trim().min(1).max(500).optional().describe("Exact line in the spoken language. Requires a lead and portrait."),
  })).min(1),
  submit: z.boolean().default(false).describe("Preview first. Only set true after the user approves the plan and credit budget."),
  max_total_credits: z.number().int().min(0).optional().describe("Required for submission. Total ceiling across the proposed shots."),
};
type Movie = z.infer<z.ZodObject<typeof movieShape>>;
type Result = ReturnType<typeof jobView>;

export function planMovie(a: Movie) {
  const count = a.shots.length;
  if (a.seconds < 3*count || a.seconds > 10*count)
    throw Error(`For ${a.seconds}s supply ${Math.ceil(a.seconds/10)} to ${Math.floor(a.seconds/3)} shots, each lasting 3–10s.`);
  if (!!a.lead !== !!a.portrait || (!a.lead && a.shots.some(s=>s.dialogue)))
    throw Error("Provide both lead and portrait for dialogue or a returning character.");
  const rate = a.resolution === "720p" ? 3 : 1;
  const shots = a.shots.map((s,i)=>{
    const duration = Math.floor(a.seconds/count) + Number(i < a.seconds%count);
    return { ...s, duration, max_credits:duration*rate };
  });
  return {seconds:a.seconds, aspect_ratio:a.aspect_ratio, resolution:a.resolution, estimated_credits:a.seconds*rate, shots};
}

export function checkMovieTools() {
  for (const bin of [process.env.FLOW_MCP_FFMPEG ?? "ffmpeg",process.env.FLOW_MCP_FFPROBE ?? "ffprobe"]) {
    try { execFileSync(bin,["-version"],{timeout:5000,windowsHide:true,stdio:"ignore"}); }
    catch { throw Error("Install FFmpeg and ffprobe before submitting a film. No shots queued."); }
  }
}

export async function movie(core: Core, a: Movie, checkTools = checkMovieTools) {
  const plan = planMovie(a);
  const scenes = plan.shots.map(({action, duration, max_credits})=>({
    prompt: a.lead ? action : [
      "Photorealistic live-action cinematography. Keep lighting, scale, materials and lens perspective physically consistent. Natural motion and contact shadows.",
      a.look, action
    ].filter(Boolean).join(" "),
    type:"video" as const, model:"Omni 1.2 Flash", aspect_ratio:a.aspect_ratio, resolution:a.resolution,
    duration, max_credits, variants:1, retries:0, download_quality:"original" as const
  }));
  const project = a.project;
  const cinema = a.lead && a.portrait ? {
    project, lead:a.lead, portrait:a.portrait, look:a.look,
    scenes:scenes.map((s,i)=>({...s,dialogue:a.shots[i].dialogue})), submit:false
  } : undefined;
  if (cinema) await core.cinema(cinema); // Check the entire dialogue script before spending anything.
  if (!a.submit) return {queued:false, ...plan, lead:a.lead, look:a.look,
    next:"Review the shots and estimated credits. To render, resubmit once with submit:true and an approved max_total_credits. Keep your client and Flow project open."};
  if (a.max_total_credits === undefined || a.max_total_credits < plan.estimated_credits)
    throw Error(`Approve at least ${plan.estimated_credits} credits or shorten the film. No shots queued.`);
  checkTools();
  const clips:string[] = [], ids:string[] = [];
  let projectUrl:string|undefined;
  // Stop at the first failed take. Never resubmit a charged shot on a timeout.
  for (const [i,scene] of scenes.entries()) {
    const {flow} = await core.status({detailed:false}) as {flow:{signedIn:boolean;inProject:boolean;url:string}};
    if (!flow.signedIn || !flow.inProject || !flow.url || (projectUrl && flow.url!==projectUrl))
      throw Error(`Open the same signed-in Flow project before continuing. Stopped before shot ${i+1}. ${clips.length} clips saved in ${project}.`);
    projectUrl = flow.url;
    const batch = await (cinema ? core.cinema({...cinema,scenes:[cinema.scenes[i]],submit:true})
      : core.generate({project,scenes:[scene]})) as {jobs:Result[]};
    const id = batch.jobs[0].id;
    ids.push(id);
    let result;
    do {
      result = await core.wait({job_ids:[id],timeout_seconds:30}) as {finished:boolean;jobs:Result[]};
    } while (!result.finished);
    const job = result.jobs[0];
    const clip = job?.files.find(f=>/\.(mp4|webm|mov)$/i.test(f));
    if (job?.status!=="done" || !clip) throw Error(`Stopped at shot ${i+1} (${id}). ${job?.error || job?.status || "Missing job"}. Keep the ${clips.length} saved clips. Check flow_status before any retry.`);
    clips.push(clip);
  }
  const film = await core.assemble(z.object(shapes.assemble).parse({project, clips, output_name:"movie-"+randomUUID().slice(0,8)}));
  return {film, job_ids:ids, estimated_credits:plan.estimated_credits};
}
