# Connect FramePilot to your assistant

[Download the latest ZIP](https://github.com/hemantlohar388/framepilot-mcp/archive/refs/heads/main.zip) · [Hindi guide](HINDI.md) · [Movie examples](#ask-for-a-movie)

## Start here

1. Install [Node.js 22 or newer](https://nodejs.org/), [Chrome](https://www.google.com/chrome/) and [FFmpeg with ffprobe](https://ffmpeg.org/download.html). Use a computer that can stay awake during a render. Check that your own Google account can access [Flow](https://flow.google.com/).
2. Extract the ZIP into a permanent folder. Check the source before running it. The folder must stay there because your client will use an absolute path.
3. On Windows open **Connect FramePilot.cmd**. On macOS open **Connect FramePilot.command**. If the launcher cannot run, open a terminal in the extracted folder and run `node scripts/connect.mjs`.
4. Select your client. The wizard installs project dependencies when missing, builds the local server and checks Chrome and media tools. Review the proposed settings. Enter **y** to connect. Launch the wizard again to connect another client.
5. Sign in yourself in the dedicated Chrome window. Open a new Flow project for your film and keep it open. If needed, run `npm run login` from the project directory. Reopen your assistant or reconnect the server. Ask it to call `flow_status` and report whether a project is open without generating anything.

Each installation uses its own Chrome profile and the signed-in user's credits. Access to the public repository does not provide access to anyone else's account. Keep Studio on localhost. Give only trusted clients access to the tools, which can use local files and operate your signed-in Flow account.

## Choose a connection

| Choice | Client | What happens |
| --- | --- | --- |
| 1 | ChatGPT Desktop on a local Codex host | Uses the [shared local MCP settings](https://learn.chatgpt.com/docs/extend/mcp). Choose this or 2 once per host. |
| 2 | Codex CLI or IDE | Adds a local command in `$CODEX_HOME/config.toml` or `~/.codex/config.toml`. Verify with `codex mcp get flow`. |
| 3 | Claude Desktop | Merges the server into [Claude Desktop JSON settings](https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers). Quit and reopen the app. |
| 4 | Claude Code | Runs [Claude's registration command](https://code.claude.com/docs/en/mcp) at user scope. The Claude CLI must be on PATH. If the CLI launcher is unavailable, use the command shown in your terminal. |
| 5 | Google Antigravity | Updates the [global MCP file](https://antigravity.google/docs/mcp/) at `~/.gemini/config/mcp_config.json`. Check the path in MCP Servers if using a different release. |
| 6 | ChatGPT Web | Requires an eligible account and a private [Secure MCP Tunnel](#chatgpt-web). |
| 7 | No assistant | Opens local Studio. Use Shots, then Cut to assemble clips. |

Existing JSON and TOML settings are backed up beside the original before changes. An existing conflicting flow entry stops setup. Review it instead of creating duplicates. A second client on the same machine normally shares the local queue. To disconnect, remove only the flow entry from the chosen client. To inspect the proposed edit after installing dependencies, use `npm run connect -- codex --preview` or substitute `chatgpt`, `claude-desktop`, `claude-code` or `antigravity`.

## ChatGPT Web

The GitHub URL and Studio port are not MCP endpoints. ChatGPT Web needs a hosted connection. The wizard supports OpenAI's [official stdio tunnel workflow](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) where available.

1. Check [account and workspace permissions](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt). Use a private tunnel dedicated to your own account. Sharing the connection could give other users control of your computer's Flow session.
2. Use the official guide to create the tunnel, install `tunnel-client` on the same machine as FramePilot, and configure its authorization securely. Keep credentials out of chat and Git. Sign into Flow locally with `npm run login`.
3. Run the wizard, choose **6** and enter only your tunnel ID. It creates a named local profile, runs the tunnel check and starts the client. Keep that terminal open. Save the printed restart command.
4. In ChatGPT open **Plugins → Add custom MCP server → Tunnel**. Choose your tunnel and review the permissions before connecting. If your workspace does not offer this, use a supported desktop client or Studio.

The computer running Flow saves the MP4. For a long job, keep the app and tunnel running. If the connection drops, check the job queue and local files before retrying.

## Ask for a movie

**Vertical short**

> Use flow_movie to preview a 20-second realistic vertical film of a potter shaping a clay cup in morning light. Write three different shots, keep the same hands and studio, and show the credit estimate. Do not submit yet.

**Long film**

> Plan a five-minute 16:9 realistic nature documentary about a river from source to sea. Use 30 distinct shots with consistent colour and natural movement. Call flow_movie in preview mode, then wait for my budget approval.

**Dialogue**

> Use my saved Flow portrait asset:Mira as the lead. Preview three 6-second shots at a quiet station. In the second shot Mira says “क्या तुमने सुना?” Keep her blue coat and the warm light consistent. Show me the plan before spending credits.

When the plan looks right, approve the total budget in your assistant. It should submit the same plan once with `submit: true` and an explicit `max_total_credits`, then collect the task with `flow_wait`. Each shot gets one attempt. The tool stops at the first failure and keeps completed clips. The final MP4 includes only this job’s clips in order. It keeps native clip audio. For custom narration and editing, open the Cut panel in Studio.

Shot lengths are evenly divided into 3–10 seconds. For very long stories, plan in chapters, keep each chapter's MP4 and join those files with `flow_assemble`. Model availability, credits, storage, client limits and session lifetime affect practical length. A reference guides appearance but cannot guarantee an identical face or perfect lip sync.
