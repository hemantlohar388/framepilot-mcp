import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "node:net";
import { request } from "node:http";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { JobQueue } from "../dist/queue.js";

test("restart history never replays a finished job", () => {
  let calls = 0;
  const queue = new JobQueue(async () => { calls++; return []; });
  queue.restore([{id:"done",status:"done",files:["clip.mp4"]}]);
  assert.deepEqual(queue.get("done").files,["clip.mp4"]);
  for (const status of ["queued","running"])
    assert.throws(() => queue.restore([{id:status,status}]), /unfinished/);
  assert.equal(calls,0);
});

test("one connection survives a busy restart, failed update and automatic recovery", {timeout:100000}, async () => {
  const portCheck = createServer().listen(0,"127.0.0.1");
  await once(portCheck,"listening");
  const port = String(portCheck.address().port);
  await new Promise(done => portCheck.close(done));
  const base = "http://127.0.0.1:" + port;
  const dir = mkdtempSync(join(process.cwd(),".restart-test-"));
  const client = new Client({name:"reload-check",version:"1"});
  let upload;
  try {
    for (const folder of ["dist","studio"]) cpSync(folder,join(dir,folder),{recursive:true});
    const transport = new StdioClientTransport({
      command:process.execPath,args:[join(dir,"dist","index.js")],stderr:"pipe",
      env:{FLOW_MCP_HOME:dir,FLOW_MCP_PORT:port,FLOW_MCP_AUTO_RELOAD:"1"}
    });
    transport.stderr?.resume();
    await client.connect(transport);
    const headers = {"x-flow-token":readFileSync(join(dir,"token"),"utf8")};
    const state = async () => (await fetch(base+"/api/runtime",{headers,signal:AbortSignal.timeout(2000)})).json();
    async function until(matches) {
      let latest;
      for (let i=0;i<150;i++) {
        try { latest=await state(); if (matches(latest)) return latest; } catch {}
        await sleep(150);
      }
      assert.fail("Unexpected runtime state: "+JSON.stringify(latest));
    }
    const first = await state();
    assert.equal(first.auto,true);
    assert.equal((await fetch(base+"/api/restart",{method:"POST"})).status,401);
    assert.equal((await fetch(base+"/api/restoreHistory",{method:"POST",headers})).status,404);
    assert.match(await (await fetch(base)).text(),/Restart MCP/);
    const check = async () => {
      assert.ok((await client.listTools()).tools.some(t=>t.name==="flow_cinema"));
      const reply = await client.callTool({name:"flow_cinema",arguments:{
        project:"Test",lead:"Asha",portrait:"asset:Asha",scenes:[{prompt:"Reads a letter"}]
      }});
      assert.equal(JSON.parse(reply.content[0].text).queued,false);
    };
    await check();
    // Deliberately keep a local upload open. Nothing goes to Google.
    upload=request(base+"/api/upload",{method:"POST",headers});
    upload.on("error",()=>{});
    upload.write("one");
    await sleep(150);
    const restart=await fetch(base+"/api/restart",{method:"POST",headers});
    assert.equal(restart.status,202);
    await restart.json();
    assert.equal((await until(s=>s.state==="waiting")).instance,first.instance);
    const done=once(upload,"response");
    upload.end("two");
    const [response]=await done;
    assert.equal(response.statusCode,200);
    response.resume();
    const second=await until(s=>s.instance!==first.instance);
    await check();
    const file=join(dir,"dist","runtime.js");
    const source=readFileSync(file,"utf8");
    writeFileSync(file,"throw new Error('test import failure');");
    assert.equal((await until(s=>s.state==="failed")).instance,second.instance);
    await check();
    writeFileSync(file,source+"\n// restored build\n");
    await until(s=>s.instance!==second.instance && s.state==="ready");
    await check();
  } finally {
    upload?.destroy();
    await client.close();
    rmSync(dir,{recursive:true,force:true,maxRetries:5});
  }
});
