import test from "node:test";
import assert from "node:assert/strict";
import { config, ports } from "../scripts/setup.mjs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";

test("config preserves spaces and Windows paths", () => {
  const path = "C:\\My Studio\\dist\\index.js";
  assert.deepEqual(JSON.parse(JSON.stringify(config(path))).mcpServers.flow.args, [path]);
});
test("port validation covers conflicts and invalid overrides", () => {
  assert.ok(ports({}));
  for (const value of ["9333", "", "-1", "1.1", "65536", "bad"]) {
    assert.equal(ports({ FLOW_MCP_PORT: value }), false);
  }
});
test("MCP handshake, tool inventory and Studio work offline", { timeout: 30000 }, async () => {
  const listener = createServer().listen(0, "127.0.0.1");
  await once(listener, "listening");
  const port = String(listener.address().port);
  await new Promise(done => listener.close(done));
  const home = mkdtempSync(join(tmpdir(), "framepilot-"));
  const client = new Client({ name: "offline-test", version: "1" });
  try {
    await client.connect(new StdioClientTransport({
      ...config().mcpServers.flow,
      env: { FLOW_MCP_HOME: home, FLOW_MCP_PORT: port }
    }));
    const tools = (await client.listTools()).tools.map(t => t.name);
    for (const name of "status generate cinema movie wait cancel retry assets download agent_images edit extend continue trash character character_edit new_project characters techniques narrate voices assemble transcribe captions presenter".split(" ")) {
      assert.ok(tools.includes("flow_" + name), name);
    }
    const preview = await client.callTool({name:"flow_cinema",arguments:{
      project:"Mock", lead:"Asha", portrait:"asset:Asha", scenes:[{prompt:"She walks."}]
    }});
    assert.equal(JSON.parse(preview.content[0].text).queued,false);
    const film = await client.callTool({name:"flow_movie",arguments:{
      project:"River",seconds:15,aspect_ratio:"9:16",shots:[{action:"Rain"},{action:"Dawn"}]
    }});
    const plan = JSON.parse(film.content[0].text);
    assert.equal(plan.queued,false);
    assert.equal(plan.estimated_credits,45);
    assert.deepEqual(plan.shots.map(s=>s.duration),[8,7]);
    const url = "http://127.0.0.1:" + port;
    assert.match(await (await fetch(url)).text(), /<title>FramePilot Studio<\/title>/);
    assert.equal((await fetch(url + "/api/status")).status, 401);
  } finally {
    await client.close();
    rmSync(home, { recursive: true, force: true, maxRetries: 3 });
  }
});
