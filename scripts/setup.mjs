import { spawnSync } from "node:child_process";
import { statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const entry = fileURLToPath(new URL("../dist/index.js", import.meta.url));
export function config(path = entry) {
  return { mcpServers: { flow: { command: process.execPath, args: [path] } } };
}

export function ports(env) {
  const studio = Number(env.FLOW_MCP_PORT ?? 8787);
  const chrome = Number(env.FLOW_MCP_CDP_PORT ?? 9333);
  const valid = [studio, chrome].every(n => Number.isInteger(n) && n > 0 && n <= 65535);
  return valid && studio !== chrome;
}

export async function diagnose() {
  const checks = [];
  function check(name, ok, fix, optional = false) {
    checks.push({ name, ok, optional, ...(ok ? {} : { fix }) });
  }
  check("Node.js 22+", Number(process.versions.node.split(".")[0]) >= 22, "Install Node 22 or newer");
  check("Server build", !!statSync(entry, { throwIfNoEntry: false })?.isFile(), "Run npm ci and npm run build");
  check("Port settings", ports(process.env), "Use distinct FLOW_MCP_PORT and FLOW_MCP_CDP_PORT values from 1 to 65535");
  try {
    const { chromeExecutable } = await import("../dist/chrome.js");
    check("Chrome", statSync(chromeExecutable()).isFile(), "Point FLOW_MCP_CHROME to a file");
  } catch (err) {
    check("Chrome", false, err.code === "ERR_MODULE_NOT_FOUND" ? "Run npm ci and npm run build first" : "Set FLOW_MCP_CHROME to Chrome's executable");
  }
  for (const name of ["ffmpeg", "ffprobe", "whisper-cli"]) {
    const result = spawnSync(name, [name === "whisper-cli" ? "--help" : "-version"], {
      timeout: 4000, windowsHide: true, stdio: "ignore"
    });
    check(name, result.status === 0, "Check installation and PATH", true);
  }
  return { ready: checks.every(c => c.ok || c.optional), checks };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  if (process.argv.includes("--config")) {
    console.log(JSON.stringify(config(), null, 2));
  } else {
    const result = await diagnose();
    if (process.argv.includes("--json")) console.log(JSON.stringify(result, null, 2));
    else for (const c of result.checks) {
      console.log((c.ok ? "[OK] " : c.optional ? "[OPTIONAL] " : "[FIX] ") + c.name + (c.ok ? "" : " - " + c.fix));
    }
    if (!result.ready) process.exitCode = 1;
  }
}
