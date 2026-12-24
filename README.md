![FramePilot MCP workflow from shot planning through assembly](framepilot.svg)

# FramePilot MCP

**Direct Google Flow from Claude, Codex or a local control panel.** Plan a sequence, keep characters consistent across shots and assemble the finished clips. FramePilot drives a dedicated Chrome profile. Generation uses your Google account and may spend Flow credits.

[Quick start](#quick-start) · [First film](#your-first-film) · [24 MCP tools](#tools) · [Troubleshooting](#if-something-goes-wrong) · [Beginner guide](GETTING-STARTED.md)

| Plan | Generate | Finish |
| :--- | :--- | :--- |
| Save your cast and reference frames | Queue scenes with a credit limit | Join clips and mix narration |
| Choose camera techniques | Retry a shot or extend a take | Review transcripts and burn captions |

## Cinema mode

In **Shots → Cinema**, give the lead a name and one approved portrait. Add continuity notes for clothing, light, lens and voice. Write each action separately and put spoken words in **Exact dialogue**. Use **Check shots** before queuing. This local preview spends no credits. For a new lead, start another batch with the same project name.

Every shot gets the portrait first. Frame endpoints and chaining conflict with portrait references in Flow, so Cinema rejects these combinations. Dialogue timing uses a rough 2.5 words per second with 0.6 seconds for pauses. The preview cannot verify an online asset or predict the finished face.

Call `flow_cinema` with the following example after replacing the asset title with one from your project. Set `submit` to true only when ready to spend credits.

~~~json
{
  "project": "The Station",
  "lead": "Mira",
  "portrait": "asset:Mira",
  "look": "Navy coat, steady low voice, warm window light, 50 mm lens",
  "submit": false,
  "scenes": [
    {"prompt":"Mira looks up from her ticket.","dialogue":"क्या तुमने सुना?","duration":4},
    {"prompt":"Mira listens as the station lights go out.","duration":4}
  ]
}
~~~

In **Cut**, add clips manually and click **Sync** to compare a take with the first shot. Check facial proportions, lighting and hand movement. Use half speed and 24 fps steps. Use **Show audio waveform** on a take up to 60 seconds and 64 MB. Click the waveform to seek. Mark a lip event and the corresponding sound. FramePilot calculates the shift for the assembled film. For example, if speech starts 120 ms late, use `"trims": [{"audio_offset_ms": -120}]` with `flow_assemble`. This shifts the clip’s entire native soundtrack by up to two seconds and pads or trims its edges. It leaves the original file and separate narration alone. Recheck the export. If mouth shapes or identities drift, select another take.

## Restart without rebooting

Open [Studio](http://127.0.0.1:8787) and click **Restart MCP**. The local worker waits for queued shots, uploads and active requests. The assistant connection stays open. Job history transfers to the replacement without repeating paid requests. Studio offers **Refresh Studio** when the worker changes so you can save any edits before refreshing the page.

**Auto reload** watches local compiled JavaScript in `dist`. After a new build settles, the worker loads it and registers the tools before switching. If imports fail, Studio reports a failed update and keeps the previous worker. Fix the build and rebuild. Set `FLOW_MCP_AUTO_RELOAD=0` before launch to use manual restarts only. This does not download code from GitHub.

**First upgrade from an older build** — disconnect and reconnect Flow in the assistant once, or fully quit and reopen the app owning the server. If running standalone, close and reopen the Studio launcher instead. The same step applies to changes to the launcher, supervisor, Node version or environment. No computer reboot is needed.

## Long films and automatic corner cleanup

**New Flow downloads** get a local FFmpeg pass that fills the standard bottom-right Flow sparkle from nearby pixels. This runs before a shot becomes the reference for the next one. The original stays in the project’s `.originals` folder. The online Flow asset is unchanged. Install FFmpeg and ffprobe before generating. If cleanup fails, the job note or download warning identifies the unprocessed file.

The filter assumes the standard Flow layout. It can soften detail at that position, including on unmarked clips. Review the corner after export. Moving marks and other placements can remain. Set `FLOW_MCP_KEEP_WATERMARK=1` to skip this pass. This feature does not target invisible provenance marks. Follow applicable AI disclosure requirements.

**To make a longer film**, use one project name across batches of shots. For continuity, set `chain_previous: true` after the first scene in each batch. Pass the last clip path as `first_frame` when starting the next batch. In Studio, open Cut and assemble the project, or call `flow_assemble` with the same project name.

FramePilot sorts scene numbers numerically and renders groups of up to 12 clips before joining the groups. It applies final narration, music and the end card once. There is no fixed film duration or 100-scene ceiling. Flow still limits individual generations. Budget for credits per shot, intermediate storage and encoding time. Keep the server running until export finishes.

## Quick start

Install Node.js 22+ and Chrome. From the extracted project folder, run the following commands. For a Git checkout, see [Install](#install).

~~~sh
npm ci
npm run build
npm run doctor
npm run login
npm run studio
~~~

Sign in to Google in the dedicated window when prompted. Open [FramePilot Studio](http://127.0.0.1:8787) while the server is running. The original **Flow Studio.cmd** and **Flow Studio.command** shortcuts still work.

### Connect an assistant

Run `npm run --silent config` to print a JSON configuration with the full Node and server paths. Merge its flow entry into your existing MCP settings. For Codex TOML and other clients, see [connection instructions](#connect-it-to-claude-codex-or-antigravity).

### Check your setup

- `npm run doctor` checks Node, the compiled entry point, Chrome, port settings and optional media tools. It does not check login, available credits or whether ports are in use.
- `npm run --silent doctor -- --json` prints a machine-readable report. Missing optional tools do not fail the check.
- `npm test` builds the project and checks the MCP connection, tool list and local Studio without spending Flow credits.

Existing installations keep their flow tool names, environment variables, Chrome profile and output folders. This independent edition is based on [GTAI-1/flow-mcp](https://github.com/GTAI-1/flow-mcp) under the [ISC license](LICENSE). It is unaffiliated with Google.


## What you need

| | |
|---|---|
| **macOS or Windows 10/11** | Developed and tested on macOS. Windows is supported (Chrome, the Recycle Bin and the panel launcher all have Windows versions), but it hasn't been run on a real PC yet, so please report anything that breaks |
| **Node.js 22 or newer** | `node --version` |
| **Google Chrome** | Any recent version |
| **A Google account** | Flow access and available credits. Limits and resolution options depend on your account. |
| **FFmpeg** *(optional)* | Mac: `brew install ffmpeg` · Windows: `winget install Gyan.FFmpeg`. Needed for automatic Flow corner cleanup, joining clips, mixing music and recording narration |
| **A Google AI Studio key** *(optional, free)* | Only for the Google narration voices. See below |
| **whisper.cpp** *(optional, free)* | Only for captions: it hears the words, on your computer. Mac: `brew install whisper-cpp` · Windows: `whisper-cli.exe` from [the whisper.cpp releases](https://github.com/ggml-org/whisper.cpp/releases), on your PATH. The speech model it needs downloads by itself the first time you caption a video: 148 MB for English, 574 MB for any other language |

A display must stay awake: the Chrome window is really being driven, so the machine cannot be
headless or asleep mid-run.

---

## Install

```bash
git clone https://github.com/hemantlohar388/framepilot-mcp.git
cd framepilot-mcp
npm install
npm run build
```

> **Mac: do not put this folder in `~/Desktop`, `~/Documents` or `~/Downloads`.** macOS protects those
> folders, and apps that launch the server from there can be refused permission to read its own
> files (`EPERM: operation not permitted`). `~/framepilot-mcp` or anywhere in your home folder is fine.
>
> **Windows: keep it out of folders OneDrive syncs** (often Desktop and Documents), where files can be held
> online-only. `C:\Users\<you>\framepilot-mcp` is fine.

Then sign in, once:

```bash
npm run login
```

That opens the dedicated Chrome window. Sign into Google by hand, open (or create) a Flow project,
and leave the window open. The program never types your password; it only uses the session you
created. That Chrome profile lives in `~/.flow-mcp/chrome-profile` and is separate from your
everyday browser.

---

## Connect it to Claude, Codex or Antigravity

**Claude Code**

```bash
claude mcp add --scope user flow -- node /absolute/path/to/framepilot-mcp/dist/index.js
```

`--scope user` makes it available in every folder; the default (`local`) only works in the folder you ran it from.

**Claude Desktop**: add to `claude_desktop_config.json` (Mac: `~/Library/Application Support/Claude/`, Windows:
`%APPDATA%\Claude\`). On Windows, write the path with doubled backslashes, like
`"C:\\Users\\you\\framepilot-mcp\\dist\\index.js"`:

```json
{ "mcpServers": { "flow": { "command": "node", "args": ["/absolute/path/to/framepilot-mcp/dist/index.js"] } } }
```

**Codex**: add to `~/.codex/config.toml` (on Windows, `%USERPROFILE%\.codex\config.toml`):

```toml
[mcp_servers.flow]
command = "node"
args = ["/absolute/path/to/framepilot-mcp/dist/index.js"]
```

Or run `codex mcp add flow -- node /absolute/path/to/framepilot-mcp/dist/index.js`. No timeout setting is needed:
Codex, like most MCP apps, gives up on a tool call after 60 seconds, so any call that runs longer than about
45 seconds (creating a character, a 1080p download) answers with a task id instead and keeps working, and
`flow_wait` collects the result.

**Antigravity** (Google's coding app): add a `flow` entry to `mcp_config.json`. On a Mac it lives in
`~/.gemini/antigravity/`; you can also open it from the agent panel's **…** menu → **Manage MCP Servers** →
**View raw config**. Keep any servers already listed and add this one beside them:

```json
{ "mcpServers": { "flow": { "command": "node", "args": ["/absolute/path/to/framepilot-mcp/dist/index.js"] } } }
```

**Other MCP apps** (Cursor, VS Code and others) take the same command and arguments in their own MCP
settings. ChatGPT in the browser or the ChatGPT app can't use it: its connectors only reach servers on
the internet, and this tool has to run on your own computer to drive your Chrome window.

Developed and tested with Claude. Codex and Antigravity speak the same protocol, so they should work the
same way, but neither has been tried yet, so please report how it goes. Running two of them at once is safe:
the first one started drives Flow, and the others pass their requests to it.

Restart the app, then ask it: *"check my Flow session"*. You should get your plan and credit balance
back. Everything after that is plain English; you never type tool names.

---

## Your first film

Nothing below costs a credit until step 4, and the assistant asks before spending.

1. **Check the session.** *"Check my Flow session."* This confirms sign-in, plan and credits.
2. **Make a character.** *"Create a character called Pip, a small lamplighter in a flat cartoon style."*
   Flow draws the portrait. Free.
3. **Draw the key frames.** *"Draw three stills with Pip: a dark rooftop, him lighting a lamp, the
   whole hillside glowing. Match each one to the last."* Free: stills cost nothing, so get the look
   right here before spending.
4. **Shoot it.** *"Turn those into three 10-second shots, each starting where the last one ended,
   360p, no more than 10 credits each."* This spends credits: 30 in all, inside the 50 free ones a day
   (720p costs three times as much). The price is read from Flow's own quote first and the scene is
   skipped if it is over your cap.
5. **Narrate it.** *"Record this line with a warm documentary voice."* Free, any length.
6. **Cut it.** *"Join the three shots under the narration, don't freeze the last frame."*
   The finished file lands in `~/flow-mcp-out/<project>/`.

---

## The control panel

The same features, without an AI assistant in the loop:

```bash
npm run studio     # then open http://127.0.0.1:8787
```

or double-click **Flow Studio.command** (Mac) or **Flow Studio.cmd** (Windows).

Eight tabs, in the order you would use them:

- **Cast**: reusable characters. Create them, edit them in place, or build one from a picture.
- **Frames**: free stills, with *match previous frame* to keep a set on-model.
- **Shots**: paid clips, with first/last frames, chaining, a live credit estimate, and a card that
  continues a finished clip from its own last frame.
- **Voice**: free narration with Kokoro (the default: 28 voices, runs on your computer, no key) or Google's
  voices. Your saved narrations are listed
  here to play or delete, and there's a field for your Google AI Studio key (checked with Google, stored
  only on your computer; never paste it into a chat).
- **Restyle**: change a clip you already have.
- **Cut**: join any videos into one film, in the order you pick. Upload one, or choose from films you've
  already made. Add a narration (from your saved ones or an upload) and music, and turn the clips' own
  sound down so the narration sits on top.
- **Captions**: put the spoken words on screen, the way short-form videos do, on wide or vertical videos.
  Pick a video and the language spoken in it (about 100 languages, or Detect automatically), choose a
  style (Bold pop, Highlight, Word by word, Clean, Boxed), where it sits (bottom,
  middle, top, an exact height, or tap the preview), its size (a slider), its letters (normal, CAPS or lowercase) and
  highlight colour, and see it on a real frame of your video before anything is made. Fix any misheard
  word in the text box and it keeps its timing; press Enter to start a new caption. Saves `<name>-captions.mp4` plus an `.srt` for YouTube.
  Everything happens on your computer; nothing is uploaded.
- **Library**: everything in your Flow project. Download it again for free (a scene comes down as one
  finished film, not loose clips), or move it to Flow's Trash.

A progress monitor and a gallery of your saved work sit alongside. The gallery shows stills or clips
on the tabs that use them. On a wide screen, each side scrolls on its own. Two kinds of delete, clearly
labelled: **Move to the Mac's Trash / Recycle Bin** removes a file from your computer; **Move to
Flow's Trash** removes it from your Flow project only. Both can be undone.

The panel ships with the repo but is not started for you: run `npm run studio` when you want it.
Opening `studio/index.html` as a plain file does nothing; the page needs the server behind it, and
says so in red if you try.

Claude's own process serves the same panel while it runs. Whichever process starts first owns the
Chrome tab and the job queue; the other talks to it over a local API, so Claude and the panel always
agree on what is running. That API listens on 127.0.0.1 only and needs a per-run token
(`~/.flow-mcp/token`).

---

## Tools

| Tool | Purpose |
|---|---|
| `flow_status` | Session state (signed in, project open, plan, credits left), queue, pacing, prompt playbook |
| `flow_cinema` | Preview or submit live-action shots with one shared portrait, continuity notes and dialogue pacing checks |
| `flow_generate` | Queue scenes: prompt, image or video, model, aspect, duration, resolution, variants, first/last frame, reference images, `max_credits` cap |
| `flow_wait` | Wait for jobs, or for the task id of a slow call; returns file paths and results. Answers within about 40 s, so call again until `finished` is true |
| `flow_cancel` | Cancel a job that has not started |
| `flow_retry` | Re-queue failed jobs with the same settings and file names (a failed tile is first retried inside Flow with its own free Retry button: `retries`, default 1) |
| `flow_assets` | List images and videos already in the Flow project (usable as `asset:<title>`) |
| `flow_download` | Download existing project media without regenerating. Free, including the 1080p / 2K upscale. A scene comes down as one stitched film. `collection` brings a whole Flow collection down as one ZIP of originals |
| `flow_trash` | Move an image, video or scene in the Flow project to Flow's Trash, where it can be restored. Exact title only; refuses if two items share it; never deletes permanently |
| `flow_agent_images` | Fast image batch: hands up to 50 scenes to Flow's own Agent mode, rendered in parallel (20 images in ~204 s), 0 credits. The finished images are gathered into a Flow collection and come down as ONE ZIP of originals, checked against the batch and downloaded again if one is missing; if that step fails, the batch stops and says where the images are, and never downloads them one by one. If Agent mode cannot be used at all, the batch stops with the reason. Each image is matched back to its scene by its stored prompt, so file numbers are right in any finish order. Scenes the agent drops are re-asked of it (up to 2 rounds), then re-run one by one. `references` attaches characters, places and objects once in the agent's composer (like its + button), and `scene_references` says which scenes use which, so a whole story stays on-model; scenes made one by one keep their references |
| `flow_edit` | Video-to-video edit of a clip already in the project (relight, weather, remove objects). Flow shows no quote first; about 20 credits for a 4 s clip |
| `flow_extend` | Make a clip in the project longer with Flow's own Extend: 3 to 10 s at a time, continuing seamlessly from its end into the same clip, so call it again for a longer single shot. The price is read first (1 credit a second at 360p, 3 at 720p) and `max_credits` applies. Google needs a paid AI plan for this one |
| `flow_continue` | Start a clip from the last frame of an existing one **with a character or your avatar still attached**. The composer allows a start frame or attached characters, never both, so this drives Flow's agent mode, which does both. No quote beforehand |
| `flow_character` | Create a reusable character from a description (Flow draws the portrait) or an image, with a personality and a stock voice; use it as `asset:<name>` |
| `flow_character_edit` | Restyle an existing character in place (free) and save the new portrait; name, personality and voice are kept, so every scene referencing it updates. Pass `look` with the updated description; with only a name it re-saves the current portrait |
| `flow_characters` | List the project's characters |
| `flow_techniques` | 39 film-technique prompt presets (camera moves, product shots, transitions, image commands); pass an id as a scene's `technique` |
| `flow_narrate` | Free narration audio, any length: `kokoro` (the default, a voice that runs on your computer, 28 voices and a `speed`), or `gemini` (Google AI Studio text-to-speech, with the same voices Flow has, plus a `style` note; falls back to Kokoro when the daily limit is used up) |
| `flow_voices` | Narrator voices available, whether Kokoro's model is downloaded yet, and whether a Google key is set up |
| `flow_captions` | Burn spoken-word captions into any video, landscape or vertical, in one of five styles, at any height and size, in normal, capital or lowercase letters, in about 100 languages; returns the transcript so a misheard word can be fixed and the call repeated (local whisper.cpp, Chrome and FFmpeg, no credits) |
| `flow_transcribe` | Hear the words in any video or audio on your computer, with each word's start and end time (local whisper.cpp, free) |
| `flow_assemble` | Join clips into one MP4 (a project's clips, or any you list, in order) with optional music and voiceover, and separate volume for the clips' own sound. A voiceover can also be built line by line (`voice_lines`), each line cut from a take and placed at its own moment, for narration timed to on-screen titles (local FFmpeg, no credits) |

**Continuity between shots:** `chain_previous` (this clip starts on the last frame of the previous
one), `first_frame` + `last_frame` (animate between two stills you chose), `reference_images` (keep a
character or product consistent). Flow's *composer* takes either frames or references, never both, so
when you need a start frame **and** a character locked together, use `flow_continue`, which goes through
Flow's agent mode and does both.

Output lands in `~/flow-mcp-out/<project>/scene-NN.ext`.

### Narration voices

`flow_narrate` uses **Kokoro** by default: a free voice that runs on your own computer, with no key, no daily
limit and no length cap. Pick any of its 28 English voices (American and British) and a speed. It is not part of
`npm install`: the first take downloads it once (about 500 MB, the voice engine and its model, a minute or two)
into `~/.flow-mcp`; after that a take records in a couple of seconds.

#### Google's voices (optional)

For Google's voices (the same ones Flow offers), get a free key from
[Google AI Studio](https://aistudio.google.com/apikey) and paste it into **FramePilot Studio → Voice → Google AI Studio
key → Save key**. It's checked with Google before it's saved, and stored only on your computer. Or set
`GEMINI_API_KEY`. Either way, never paste the key into a chat; it would end up in the conversation history.

---

## Behaviour and settings

- One generation at a time, with a random 25–70 second pause between them. The page carries an
  invisible reCAPTCHA; this drives the real interface at human pace and does nothing to evade it.
- Before each generation the server reads Flow's own credit quote and skips the scene if it exceeds
  `max_credits` (default 25). A `max_credits` given once for the whole call applies to every scene that sets none.
- Both Flow layouts work: the classic one (a Flow Agent switch in the prompt box) and Google's new Flow Agent layout
  (early access for AI Ultra since December 2026: no switch, `/image`, `/video` and `/animate` commands instead). The
  server looks at the page before each step and takes the matching route, so there is nothing to set.
- Any Google account language works. The server finds Flow's buttons by their English names, so its
  Chrome window always shows Flow in English (it adds `?hl=en` to the address). Your account's own
  language setting is never changed, and prompts can be written in any language.
- Environment variables: `GEMINI_API_KEY`, `FLOW_MCP_PORT` (8787), `FLOW_MCP_OUTPUT`,
  `FLOW_MCP_HOME`, `FLOW_MCP_CDP_PORT` (9333), `FLOW_MCP_CHROME`, `FLOW_MCP_PAUSE_MIN_S`,
  `FLOW_MCP_PAUSE_MAX_S`.

## If something goes wrong

| Symptom | Cause |
|---|---|
| Mac: the server will not start, `EPERM: operation not permitted` | The folder is in a macOS-protected location. Move it out of `~/Desktop`, `~/Documents` or `~/Downloads` and update the path in your Claude config |
| *"Not signed in"* or *"no project open"* | Run `npm run login`, sign in, open a Flow project, leave the window open |
| A clip generated but no file arrived | The media is still in Flow. `flow_download` pulls it back for nothing. Never re-generate and pay twice |
| Everything times out | The Chrome window was closed, or the machine slept. Reopen it with `npm run login` |

---

## Updating

Tell your assistant: *"Update FramePilot MCP: in my framepilot-mcp folder, run git pull, then npm install, then npm run
build."* Check the [restart instructions](#restart-without-rebooting) for first-time upgrades. Subsequent runtime builds reload automatically.

---

## Licence and risk

Released under the [ISC licence](LICENSE).

This automates Flow's web interface. It can break whenever Google changes that interface, and
automated use may be against Google's terms of service. Use it on your own account, at your own
risk.
