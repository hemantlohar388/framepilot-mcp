import { randomBytes } from "node:crypto";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { JSONRPCMessage } from "@modelcontextprotocol/sdk/types.js";
import { openUrl } from "./platform.js";

const dir = fileURLToPath(new URL(".", import.meta.url));
function revision() {
  // Watch installed JavaScript only. Never build, download or execute an update script here.
  return readdirSync(dir).filter(f => f.endsWith(".js")).sort().map(f => {
    const st = statSync(join(dir, f), {throwIfNoEntry:false});
    return f + ":" + st?.mtimeMs + ":" + st?.size;
  }).join("|");
}

export function supervise(standalone: boolean) {
  const token = randomBytes(24).toString("hex");
  const io = new StdioServerTransport();
  let live: Worker | undefined;
  let candidate: Worker | undefined;
  let prepared = false, switching = false, online = false;
  let savedInit: JSONRPCMessage | undefined, initialized = false, replay = false;
  let observed = revision(), lastChange = 0;
  const pending = new Set<string | number>();
  const backlog: JSONRPCMessage[] = [];
  const state = (value: string) => live?.postMessage({kind:"state",value});

  function forward(value: JSONRPCMessage) {
    if (!live || !online || switching || replay) { backlog.push(value); return; }
    if ("method" in value) {
      if ("id" in value && value.id != null) pending.add(value.id);
      if (value.method === "initialize") savedInit = value;
      if (value.method === "notifications/initialized") initialized = true;
    }
    live.postMessage({kind:"rpc", value});
  }
  function flush() {
    for (const value of backlog.splice(0)) forward(value);
  }
  function attempt() {
    if (!candidate || !prepared || switching || !live || !online || replay) return;
    if (pending.size) { state("waiting"); return; }
    // Hold new MCP traffic until the current worker has atomically checked its queue and HTTP calls.
    switching = true;
    live.postMessage({kind:"drain"});
  }
  function stage() {
    if (candidate || switching || (live && !online)) return;
    lastChange = 0;
    state("loading");
    prepared = false;
    const worker = new Worker(new URL("./runtime.js", import.meta.url), {workerData:{token}, stdout:true});
    candidate = worker;
    worker.stdout.pipe(process.stderr,{end:false});
    const timeout = setTimeout(() => {
      if (candidate === worker && !prepared) void worker.terminate();
    }, 30000);
    worker.on("error", err => console.error("FramePilot worker:",String(err)));
    worker.on("exit", code => {
      clearTimeout(timeout);
      if (candidate === worker) {
        candidate = undefined;
        prepared = false;
        if (!live) process.exit(1);
        switching = false;
        live.postMessage({kind:"resume"});
        state("failed");
        flush();
      } else if (live === worker) {
        console.error("FramePilot runtime stopped unexpectedly",code);
        process.exit(1);
      }
    });
    worker.on("message", async msg => {
      if (msg.kind === "prepared" && candidate === worker) {
        clearTimeout(timeout);
        prepared = true;
        if (!live) {
          live = worker; candidate = undefined; prepared = false;
          worker.postMessage({kind:"activate",jobs:[],tasks:[]});
        } else attempt();
        return;
      }
      if (worker !== live) return;
      if (msg.kind === "online") {
        online = true;
        if (standalone && !switching) {
          if (!msg.studio) { console.error("Studio port unavailable"); process.exit(1); }
          console.log("FramePilot Studio",msg.studio);
          openUrl(msg.studio);
          if (msg.role === "client") process.exit(0);
        }
        switching = false;
        if (savedInit) {
          // Repeat only the handshake, never a generation or any tool call.
          replay = true;
          worker.postMessage({kind:"rpc",value:savedInit});
        } else flush();
      } else if (msg.kind === "rpc") {
        const value = msg.value as JSONRPCMessage;
        if ("id" in value && !("method" in value) && value.id != null) {
          if (replay && savedInit && "id" in savedInit && value.id === savedInit.id) {
            if ("error" in value) { console.error("MCP reinitialization failed"); process.exit(1); }
            if (initialized) {
              worker.postMessage({kind:"rpc",value:{jsonrpc:"2.0",method:"notifications/initialized"}});
              await io.send({jsonrpc:"2.0",method:"notifications/tools/list_changed"});
            }
            replay = false;
            flush();
            return;
          }
          pending.delete(value.id);
        }
        await io.send(value);
      } else if (msg.kind === "restart") {
        stage();
      } else if (msg.kind === "busy") {
        switching = false;
        state("waiting");
        flush();
      } else if (msg.kind === "idle" && candidate && switching) {
        const next = candidate;
        candidate = undefined; prepared = false; online = false;
        live = next;
        await worker.terminate();
        next.postMessage({kind:"activate",jobs:msg.jobs,tasks:msg.tasks});
      }
    });
  }

  if (!standalone) {
    io.onmessage = forward;
    io.onerror = err => console.error(err.message);
    process.stdin.once("end", () => process.exit(0));
    void io.start();
  }
  stage();
  setInterval(() => {
    attempt();
    if (process.env.FLOW_MCP_AUTO_RELOAD === "0") return;
    let current: string;
    try { current = revision(); } catch { return; }
    if (current !== observed) {
      observed = current;
      lastChange = Date.now();
    } else if (lastChange && Date.now()-lastChange >= 1800 && online && !candidate && !switching && !replay) {
      lastChange = 0;
      stage();
    }
  }, 750);
}
