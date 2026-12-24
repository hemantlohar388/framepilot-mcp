import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { parse } from "smol-toml";
import { z } from "zod";
import { configure, target, tunnelArgs } from "../scripts/connect.mjs";
import { movie, movieShape, planMovie } from "../dist/movie.js";

const server={command:"C:\\Program Files\\node.exe",args:["C:\\My Projects\\Flow\\dist\\index.js"]};
test("client presets respect platform paths and Codex home overrides",()=>{
  const path = (...parts)=>join("home",...parts);
  assert.equal(target("chatgpt","home",{}),target("codex","home",{}));
  assert.equal(target("codex","home",{CODEX_HOME:"sandbox"}),join("sandbox","config.toml"));
  assert.equal(target("antigravity","home",{}),path(".gemini","config","mcp_config.json"));
  assert.equal(target("claude-desktop","home",{},"darwin"),path("Library","Application Support","Claude","claude_desktop_config.json"));
  assert.equal(target("claude-desktop","home",{APPDATA:"roaming"},"win32"),join("roaming","Claude","claude_desktop_config.json"));
});
test("configuration preview, backup, repeat setup and collisions",async t=>{
  const home=mkdtempSync(join(tmpdir(),"framepilot connect "));
  t.after(()=>rmSync(home,{recursive:true,force:true}));
  for(const name of ["app.json","config.toml"]) {
    const file=join(home,name), toml=name.endsWith(".toml");
    const src=toml?'# user comment\n[mcp_servers.other]\ncommand="ok"':'{"mcpServers":{"other":{"command":"ok"}},"theme":"dark"}';
    writeFileSync(file,src);
    assert.equal((await configure(file,server)).status,"preview");
    assert.equal(readFileSync(file,"utf8"),src);
    const change=await configure(file,server,true);
    assert.equal(readFileSync(change.backup,"utf8"),src);
    const updated=readFileSync(file,"utf8");
    const entries=toml?parse(updated).mcp_servers:JSON.parse(updated).mcpServers;
    assert.equal(entries.other.command,"ok");
    assert.deepEqual(entries.flow.args,server.args);
    assert.equal((await configure(file,server,true)).status,"already connected");
    await assert.rejects(configure(file,{...server,command:"different"},true),/untouched/);
    assert.equal(readFileSync(file,"utf8"),updated);
    writeFileSync(file,"[broken");
    await assert.rejects(configure(file,server,true));
    assert.equal(readFileSync(file,"utf8"),"[broken");
  }
  const fresh=target("antigravity",home,{});
  await configure(fresh,server,true);
  assert.ok(existsSync(fresh));
});
test("private tunnel takes a tunnel ID and quoted local paths",()=>{
  assert.throws(()=>tunnelArgs("not-an-id","framepilot-test",server));
  const flags=tunnelArgs("tunnel_local123","framepilot-test",server);
  assert.ok(flags.includes("sample_mcp_stdio_local"));
  assert.match(flags.at(-1),/^".*node.exe" ".*index.js"$/);
});
const make = (count=3, extra={})=>z.object(movieShape).parse({project:"Night Train",seconds:count*8,shots:Array.from({length:count},(_,i)=>({action:"Action "+i})),...extra});
test("free preview balances a short reel and a 30-minute timeline",async()=>{
  const short=await movie({},make(3,{seconds:20,aspect_ratio:"9:16"}));
  assert.deepEqual(short.shots.map(s=>s.duration),[7,7,6]);
  assert.equal(short.estimated_credits,60);
  assert.equal(short.queued,false);
  const long=planMovie(make(225,{resolution:"360p"}));
  assert.equal(long.shots.reduce((n,s)=>n+s.duration,0),1800);
  assert.equal(long.estimated_credits,1800);
  assert.throws(()=>planMovie(make(1,{seconds:20})),/2 to 6/);
});
test("submission needs a budget and working media tools before the first job",async()=>{
  await assert.rejects(movie({},make(3,{submit:true,max_total_credits:71})),/72 credits/);
  await assert.rejects(movie({},make(3,{submit:true,max_total_credits:72}),()=>{throw Error("no ffmpeg")}),/no ffmpeg/);
});
test("film assembly uses this run's clips in order and stops on a failed shot",async()=>{
  let count=0,failed=false;
  const core={
    status:async()=>({flow:{signedIn:true,inProject:true,url:"project"}}),
    generate:async({scenes})=>{
      assert.equal(scenes[0].max_credits,24); assert.equal(scenes[0].retries,0);
      return {jobs:[{id:String(++count)}]};
    },
    wait:async({job_ids})=>({finished:true,jobs:[{status:failed?"failed":"done",files:[job_ids[0]+".mp4"]}]}),
    assemble:async args=>args.clips
  };
  const args=make(3,{submit:true,max_total_credits:72});
  const result=await movie(core,args,()=>{});
  assert.deepEqual(result.film,["1.mp4","2.mp4","3.mp4"]);
  failed=true;
  await assert.rejects(movie(core,args,()=>{}),/Stopped at shot 1/);
  assert.equal(count,4);
});
