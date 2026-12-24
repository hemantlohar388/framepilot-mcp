import { existsSync, lstatSync, readFileSync, writeFileSync, mkdirSync, renameSync, unlinkSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { config, diagnose } from "./setup.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const entry = config().mcpServers.flow;
const win = process.platform === "win32";
const options = ["chatgpt", "codex", "claude-desktop", "claude-code", "antigravity", "web", "studio"];

export function target(client, home = homedir(), env = process.env, platform = process.platform) {
  if (client === "chatgpt" || client === "codex") return join(env.CODEX_HOME || join(home,".codex"),"config.toml");
  if (client === "antigravity") return join(home,".gemini","config","mcp_config.json");
  if (client === "claude-desktop") {
    const base = platform === "win32" ? env.APPDATA || join(home,"AppData","Roaming")
      : platform === "darwin" ? join(home,"Library","Application Support") : env.XDG_CONFIG_HOME || join(home,".config");
    return join(base,"Claude","claude_desktop_config.json");
  }
  throw Error("Select a supported local client.");
}

export async function configure(file, server = entry, apply = false) {
  const stat = lstatSync(file,{throwIfNoEntry:false});
  if (stat && !stat.isFile()) throw Error("Please edit the linked configuration manually.");
  const original = stat ? readFileSync(file,"utf8") : "";
  const text = original.replace(/^\uFEFF/,"");
  const toml = file.endsWith(".toml");
  const parse = toml ? (await import("smol-toml")).parse : JSON.parse;
  const doc = text.trim() ? parse(text) : {};
  const key = toml ? "mcp_servers" : "mcpServers";
  const object = v => v && typeof v === "object" && !Array.isArray(v);
  if (!object(doc) || (key in doc && !object(doc[key]))) throw Error("Unexpected configuration format. File unchanged.");
  const servers = doc[key] ??= {};
  if (Object.hasOwn(servers,"flow")) {
    if (servers.flow?.command === server.command && JSON.stringify(servers.flow.args) === JSON.stringify(server.args) && servers.flow.enabled !== false)
      return {status:"already connected", file};
    throw Error("An existing or disabled 'flow' entry was left untouched. Review it in " + file);
  }
  servers.flow = server;
  const addition = "[mcp_servers.flow]\ncommand = " + JSON.stringify(server.command) + "\nargs = " + JSON.stringify(server.args) + "\n";
  const output = toml ? text.trimEnd() + "\n\n" + addition : JSON.stringify(doc,null,2)+"\n";
  if (parse(output)[key].flow.args[0] !== server.args[0]) throw Error("Could not validate settings.");
  if (!apply) return {status:"preview",file,addition:toml ? addition : JSON.stringify({mcpServers:{flow:server}},null,2)};
  mkdirSync(dirname(file),{recursive:true});
  const suffix = randomUUID();
  const backup = stat ? file+".framepilot-"+suffix+".bak" : undefined;
  const tmp = file+"."+suffix+".tmp";
  if (backup) writeFileSync(backup,original,{flag:"wx",mode:0o600});
  writeFileSync(tmp,output,{flag:"wx",mode:0o600});
  try {
    if (stat ? readFileSync(file,"utf8") !== original : existsSync(file)) throw Error("Settings changed during setup. Try again.");
    renameSync(tmp,file);
  } finally { if (existsSync(tmp)) unlinkSync(tmp); }
  return {status:"configured",file,backup};
}

export function tunnelArgs(id, profile, server=entry) {
  if (!/^tunnel_[A-Za-z0-9_-]+$/.test(id) || !/^framepilot-[a-z0-9-]+$/.test(profile))
    throw Error("Use your tunnel ID, never a key or password.");
  const command = [server.command,...server.args].map(path => {
    if (/["$`\r\n]/.test(path)) throw Error("Use a simple installation path for the tunnel.");
    return '"' + (win ? path.replaceAll("\\","/") : path) + '"';
  }).join(" ");
  return ["init","--sample","sample_mcp_stdio_local","--profile",profile,"--tunnel-id",id,"--mcp-command",command];
}

function run(command,args) {
  const child = spawnSync(command,args,{cwd:root,stdio:"inherit",windowsHide:true});
  if (child.error || child.status !== 0) throw Error("Could not finish "+command+". Check installation and permissions.");
}
function build() {
  if (Number(process.versions.node.split(".")[0]) < 22) throw Error("Please install Node.js 22 or newer first.");
  const npm = (args) => {
    if (!win) return run("npm",args);
    const cli = join(dirname(process.execPath),"node_modules","npm","bin","npm-cli.js");
    if (existsSync(cli)) return run(process.execPath,[cli,...args]);
    // npm.cmd fallback uses constant flags only.
    return run("cmd.exe",["/d","/c","npm.cmd",...args]);
  };
  if (!existsSync(join(root,"node_modules","smol-toml")) || !existsSync(join(root,"node_modules",".bin",win?"tsc.cmd":"tsc")))
    npm(["install","--ignore-scripts","--include=dev","--no-audit","--no-fund"]);
  npm(["run","build"]);
}
async function main() {
  const args = process.argv.slice(2);
  const preview = args.includes("--preview");
  const prompted = !args.length;
  const rl = prompted ? createInterface({input:process.stdin,output:process.stdout}) : undefined;
  try {
    console.log("\nFramePilot  /  Connect Google Flow\nKeep this folder in its final location. Requires Node 22+, Chrome and FFmpeg for finished movies.");
    if (rl) console.log("\n1  ChatGPT Desktop (Codex host)\n2  Codex\n3  Claude Desktop\n4  Claude Code\n5  Google Antigravity\n6  ChatGPT Web (private tunnel)\n7  Studio without an assistant");
    const client = rl ? options[Number(await rl.question("\nChoose 1-7: "))-1] : args[0];
    if (!options.includes(client)) throw Error("Use npm run connect -- "+options.join(" | "));
    if (!preview) {
      build();
      const checks = await diagnose();
      for (const c of checks.checks) if (!c.ok) console.log((c.optional ? "[Optional] " : "[Required] ")+c.name+" - "+c.fix);
      if (checks.checks.some(c=>["ffmpeg","ffprobe"].includes(c.name) && !c.ok))
        console.log("Install FFmpeg with ffprobe before rendering a full movie. You can still connect and preview.");
      if (!checks.ready) throw Error("Fix the required checks above and run setup again.");
    }
    const confirm = async msg => !preview && (!rl || /^y(es)?$/i.test((await rl.question(msg+" [y/N] ")).trim()));
    if (client === "web") {
      console.log("Use a private Secure MCP Tunnel where supported. Read CONNECT.md before connecting. Never share your Studio port or tunnel credentials.");
      console.log("Executable:",entry.command,"\nArgument:",entry.args[0]);
      console.log("Requires tunnel-client, your own private tunnel and authorization configured per CONNECT.md. The connected account can use your local Flow session and files.");
      if (!rl || !await confirm("Configure a personal tunnel on this computer?")) return;
      const id = (await rl.question("Tunnel ID only (never enter your API key): ")).trim();
      const profile = "framepilot-" + randomUUID().slice(0,8);
      const flags = tunnelArgs(id,profile);
      rl.close();
      run("tunnel-client",flags);
      run("tunnel-client",["doctor","--profile",profile,"--explain"]);
      console.log("ChatGPT > Plugins > Add custom MCP server > Tunnel. Keep this window open. To start again: tunnel-client run --profile "+profile);
      run("tunnel-client",["run","--profile",profile]);
      return;
    }
    if (client === "claude-code") {
      const flags=["mcp","add","--transport","stdio","--scope","user","flow","--",entry.command,...entry.args];
      console.log("Claude Code user registration:",["claude",...flags].map(v=> /\s/.test(v) ? '"'+v+'"' : v).join(" "));
      if (!(await confirm("Register with Claude Code?"))) return;
      run("claude",flags);
    } else if (client !== "studio") {
      const file = target(client);
      const plan = await configure(file);
      console.log(plan.status,file);
      if (plan.addition) {
        console.log(plan.addition);
        if (!(await confirm("Add this server and back up any existing file?"))) return;
        const result=await configure(file,entry,true);
        if (result.backup) console.log("Backup:",result.backup);
      }
    }
    if (preview) return;
    console.log("Setup complete for "+client+".");
    console.log("Next: sign in to your own Google Flow account, open a project and reconnect the assistant. Ask it to check flow_status and preview a movie. No generation was submitted.");
    if (rl && await confirm("Open the dedicated Google Flow sign-in window now?")) run(process.execPath,["dist/login.js"]);
    if (client==="studio") { rl?.close(); run(process.execPath,["dist/studio.js"]); }
  } finally { rl?.close(); }
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url)
  main().catch(err=>{console.error("Setup:",err.message);process.exitCode=1;});
