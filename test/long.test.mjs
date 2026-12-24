import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { shapes } from "../dist/core.js";
import { assemble, cleanFlowDownloads, flowCorner } from "../dist/assemble.js";

test("long shot lists retain their per-scene spending cap", () => {
  const scenes = Array.from({length: 101}, () => ({prompt:"a boat"}));
  const request = z.object(shapes.generate).parse({project:"test",scenes,max_credits:0});
  assert.equal(request.scenes.length,101);
  assert.equal(request.max_credits,0);
});

test("Flow corner location tracks the short side in both orientations", () => {
  assert.equal(flowCorner(640,360), "delogo=x=563:y=283:w=34:h=34");
  assert.equal(flowCorner(360,640), "delogo=x=283:y=563:w=34:h=34");
});

const available = ["ffmpeg","ffprobe"].every(bin => spawnSync(bin, ["-version"]).status === 0);
test("actual FFmpeg cleanup preserves originals and batches sort scene 100 after 99",
  {skip:!available || process.env.FLOW_MCP_KEEP_WATERMARK === "1", timeout:120000}, async () => {
  const dir = mkdtempSync(join(tmpdir(),"framepilot test "));
  try {
    const file = join(dir,"scene-99.mp4");
    execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","color=black:size=320x180:rate=24:duration=0.5",
      "-vf","drawbox=x=286:y=146:w=8:h=8:color=white:t=fill","-c:v","libx264",file]);
    const original = readFileSync(file);
    assert.deepEqual(await cleanFlowDownloads([file]),[]);
    const backups = join(dir,".originals");
    assert.deepEqual(readFileSync(join(backups,readdirSync(backups)[0],"scene-99.mp4")),original);
    const pixels = execFileSync("ffmpeg",["-v","error","-i",file,"-vf","crop=8:8:286:146,format=gray","-f","rawvideo","-"]);
    assert.equal(pixels.length,12*64);
    assert.ok(pixels.every(v=>v<30));
    for(let i=100;i<=111;i++) writeFileSync(join(dir,"scene-"+i+".mp4"),readFileSync(file));
    const film = await assemble({dir,output_name:"film",size:"320x180",music_volume:0});
    assert.equal(film.clips[0],file);
    assert.equal(film.clips.length,13);
    const duration = Number(execFileSync("ffprobe",["-v","error","-select_streams","v:0","-show_entries","stream=duration","-of","csv=p=0",film.output]));
    assert.ok(Math.abs(duration-6.5)<0.05);
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
});
