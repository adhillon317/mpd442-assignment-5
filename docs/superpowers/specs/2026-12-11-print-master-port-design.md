# Print Master port: design

Date: 2026-12-11. Course: MPD 442, Assignment 5. Due Sat 2026-12-12, 11:59 PM CT.
Status: **APPROVED by Azad 2026-12-11.**

## Intent and why
Port the Assignment 3 n8n agent team ("Print Master", a 3D print farm assistant) to a real app: Next.js and Node.js on Vercel, with Claude Managed Agents. Azad chose to port his existing agent rather than invent a new one, because it is already designed, tested in n8n, and fits the assignment (an agent plus two sub-agents plus a saved result).

A customer uploads a 3D model (STL, OBJ or 3MF) and says what material and color they want. The app measures the file, an AI team decides if it is printable, recommends slicer settings, saves one settings row, and replies in 3 to 5 lines.

## Goals
- A live Vercel app that works end to end with real files, including real slicer 3MFs (a vase from Bambu/Orca was the n8n test).
- Three agents, each on its own Claude model, each with its own prompt and tests.
- Planned first (this doc plus the plan are committed before code), back end test-first, front end last.
- Azad can explain every part.

## Non-goals
- No RAG, embeddings or pgvector.
- No email, long-term memory, skills table, Gmail, web search, browser login handoff, or usage tally (all left out of the slim core).
- No user accounts or Supabase Auth (the assignment does not require a login).
- No slicing or printing. The app only prepares a settings row.

## Anti-goals (a failure even if it technically runs)
- Any use of `ANTHROPIC_API_KEY`, or any secret committed to the repo.
- Changing the Vercel team slug `adhillon317` (JR's federation rule depends on it).
- Letting the AI invent measurements. Every number comes from code.
- Front-end code written before the back end is tested.

## Constraints
- Sign in to Claude through Vercel OIDC: `@anthropic-ai/sdk`, `@vercel/oidc`, the starter's `claude-client.ts`, and `createClaudeClient()` for every client. Env vars `ANTHROPIC_FEDERATION_RULE_ID`, `ANTHROPIC_WORKSPACE_ID`, `ANTHROPIC_ORGANIZATION_ID` already exist on the Vercel project `mpd442-assignment-5`. `vercel env pull` writes a 12-hour token to `.env.local` (never committed).
- Workspace budget: $10 per month.
- Vercel Hobby: functions run up to 300 s; request bodies up to 4.5 MB.
- One day to build, so scope stays small.

## Approaches considered
- **A. One managed agent** doing everything. Simplest, but drops the sub-agents and the "model per sub-agent" requirement. Rejected.
- **B. Three managed agents** mirroring n8n: Print Master calls tools that start Reader and Settings agents. Most faithful and easiest to explain. **Chosen by Azad.**
- **C. Fixed pipeline in Node**, no deciding agent. Most predictable, but not really an agent and may not count as a Managed Agent. Rejected.

## The design (approach B)

### Agents
| Agent | Model | Job | Tools |
|---|---|---|---|
| Print Master | claude-opus-5-5 | Talks to the customer, defaults material and color to white PLA, calls helpers, checks Settings against Reader numbers, saves one row, replies in 3 to 5 lines | `reader`, `settings`, `save_settings` |
| Reader | claude-haiku-5-5 | Judges the measurements and returns a verdict report: PRINTABLE, PRINTABLE WITH WARNINGS, or REJECT | none |
| Settings | claude-sonnet-5-5 (changed from haiku after the plan: it drives print quality; each helper now runs once per request to hold cost) | Recommends layer height, infill, walls, temps, speed, supports, orientation, risk, with a reason for each | none |

Prompts are carried over from the n8n workflow (see `claude/print-master-source-notes.md` and the n8n prototype `cWtd6whMcYZFafTJ`), trimmed to the slim core. Agent definitions (name, model, system prompt, tools) live in the repo as typed constants in `lib/agents/`.

### Order flow
1. Upload and message arrive at `POST /api/chat`.
2. Node code measures the file in memory: format, triangles, bodies, watertight, volume, size, fit in the 256 mm build cube, overhang percent and worst angle.
3. A Print Master session starts. Material and color default to white PLA if missing (and the reply says so).
4. Print Master calls `reader`. Our handler starts a short Reader session with the measurements and returns its report. If the verdict is REJECT, Print Master tells the customer why and stops.
5. Print Master calls `settings`. Our handler starts a Settings session with the Reader report as JSON plus material and color.
6. Print Master checks Settings against the report. Code enforces the hard rule too: supports must be yes when overhang area is above 5 percent or the max overhang is above 45 degrees.
7. Print Master calls `save_settings` once; the row goes to the database.
8. Print Master replies to the customer.

### How custom tools work (verified in the docs; see UNVERIFIED below)
A custom tool is declared on the agent with a name, description and input schema. Claude does not run it. It emits a tool request; our code runs it and sends back the result. The app opens the session's event stream before sending the user message, handles each `agent.custom_tool_use` event by running the handler and sending `user.custom_tool_result`, and finishes the turn on `session.status_idle` with stop reason `end_turn`. Reader and Settings are separate agents started inside the handlers (not the built-in subagent feature), so each has its own model and can be tested alone. Sources: platform.claude.com/docs/en/managed-agents (overview, tools, events-and-streaming, sessions).

### Environment
One shared cloud environment with limited networking and no packages. No built-in agent toolset on any agent, so no bash, files or web. The agents only think and call our tools.

### Where things live
- **File:** read from the request body only, measured immediately, never stored and never sent to an agent. Reject uploads over 4 MB.
- **Measurements:** held in a request-scoped context that the tool handlers read. `reader` takes no file argument.
- **Saved rows:** one Supabase table `print_settings` (order id, session id, file, material, color, size, each setting, measurements as JSON, reader verdict). Written by the server only, RLS on with no public policies.
- **Conversation history:** kept by the managed session. The browser remembers the session id in localStorage. No conversation table.

### Request handling on Vercel
`POST /api/chat` is a Route Handler (Node runtime, `maxDuration = 300`) that accepts multipart form data and streams server-sent events to the browser: agent messages, progress ("Reading model...", "Choosing settings..."), done, error. An internal 240 s deadline interrupts the session and tells the customer it timed out.

### Guardrails
- File names are sanitized; helper reports are wrapped in tags and treated as data, never instructions.
- Max 6 tool calls per turn; a spending budget on every session.
- Tools return `{error}` instead of throwing; Print Master apologizes and stops.
- Measurements and rule checks happen in code, not in the model.

### Repo layout
```
app/api/chat/route.ts      app/api/settings/route.ts
lib/claude/{client,runSession}.ts
lib/agents/{printMaster,reader,settings}.ts
lib/mesh/{stl,obj,threemf,measure}.ts
lib/tools/{reader,settings,saveSettings,validate}.ts
lib/db/supabase.ts
scripts/setup-agents.ts    config/agents.json (agent IDs, committed; not secrets)
docs/superpowers/{specs,plans}/   docs/compare-n8n.md
tests/{unit,fixtures,golden}
```
`scripts/setup-agents.ts` creates the environment and three agents idempotently (match by name, update on change) and writes their IDs to `config/agents.json`.

### Testing (Vitest, test-first)
- Mesh parser: fixtures built in code (ASCII and binary STL cube, OBJ cube, overhang shape, zipped 3MF with components, a transform and `p:path`); the real vase 3MF asserted at 95.8 x 95.43 x 152.15 mm (tolerance 0.05); empty, corrupt and oversize files.
- `validateSettings`: the supports rule and the white-PLA default.
- Tool handlers: tested with a fake agent runner and a fake database.
- `runSession`: fed recorded event sequences, no network.
- Three live golden runs (vase, cube, overhang piece), gated behind `LIVE=1`, recorded next to the n8n results in `docs/compare-n8n.md` as the assignment asks. Estimated cost under about $0.50 total.

### Build order (one small commit each)
1 scaffold, test command, lean `CLAUDE.md`, docs; 2 STL; 3 OBJ; 4 3MF (with `fflate`); 5 measure (fit, overhang); 6 validateSettings; 7 agent definitions and setup script, then run it; 8 runSession; 9 reader and settings handlers; 10 saveSettings and migration; 11 `/api/chat`; 12 golden runs and n8n comparison; 13 front end with Impeccable; 14 deploy and test in a private window.

## Calls made without Azad (proposals he can change)
- Reader and Settings as separate agents started from handlers, not the built-in subagent feature.
- `fflate` for unzip instead of our hand-written inflate.
- Supabase for one table only; no auth; session id in localStorage.
- Agent IDs committed in `config/agents.json`.
- Streaming with SSE rather than polling.

## Cost
Roughly $0.10 to $0.20 per order (Opus turns plus two small Haiku calls), so around 50 to 80 orders on the $10 budget. Prices are UNVERIFIED.

## UNVERIFIED (check in JR's course starter README before coding)
- Exact TypeScript SDK method names for agents, environments and session event streaming (the docs read showed Python).
- Whether the SDK adds the beta header itself; whether an agent with no built-in tools is allowed.
- How long a session takes to start; whether `createClaudeClient()` refreshes the OIDC token on Vercel.
- Opus 5.5 and Haiku 5.5 prices, and any per-session fee.
- Whether the starter's setup check expects a particular script or folder.
- Whether Vercel fluid compute (300 s limit) is on for this project.

## Left to the builder
Exact prompt wording, UI layout and copy, table column types, fixture contents, and the fine print of the SSE event shapes.
