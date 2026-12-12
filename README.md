# Print Master

MPD 442, Assignment 5: the Print Master agent from n8n (Assignment 3), ported to a real app built with Claude Code and Claude Managed Agents.

**Live app:** https://mpd442-assignment-5.vercel.app/

Upload a 3D model (STL, OBJ or 3MF, up to 4 MB) and say the material and color. Code measures the model, a Reader agent judges whether it can print on a 256 mm printer, a Settings agent recommends slicer settings, and the Print Master agent checks them, saves one row and replies in 3 to 5 lines. The saved job can be downloaded as a 3MF that carries the model and its settings.

## How it works

```
Browser (Next.js page, "Job Traveler")
  │  POST /api/chat  (file + message, answered as a live event stream)
  ▼
Vercel Function (Node)
  1. measureMesh()  ── plain code: size, fit in 256 mm, bodies, watertight, overhangs
  2. Print Master session (claude-opus-5-5, managed agent)
       ├─ tool reader        → Reader session   (claude-haiku-5-5)  verdict
       ├─ tool settings      → Settings session (claude-sonnet-5-5) settings
       └─ tool save_settings → code checks the rules, then one row in Supabase
  3. Reply, then "done" with the order id
  GET  /api/settings → recent rows for the table
  POST /api/export   → model + saved settings as a portable 3MF (no AI call)
```

| Agent | Model | Why that model |
|---|---|---|
| Print Master | `claude-opus-5-5` | Plans the order, calls the helpers, checks their answers against the measurements and writes the reply. |
| Reader | `claude-haiku-5-5` | Turns measured numbers into a verdict. A simple, fast job. |
| Settings | `claude-sonnet-5-5` | Settings decide print quality. It started on Haiku and was moved up during review; each helper runs once per request to hold cost. |

The AI never invents measurements: every number comes from code. Hard rules are enforced in code as well as in the prompts: build volume 256 mm (too-large models are rejected before any agent runs), supports when overhang area is over 5% or the worst overhang is over 45°, white PLA when no material is given, temperature ranges per material, speed limits, a 6-tool-call cap, a 240 s deadline and a 50-cent budget per session. When the API budget is used up, the page shows "We ran out of money".

## Stack and why

- **TypeScript, Next.js (App Router), React, Tailwind**: the course's recommended front end; one repo holds the page and the API routes.
- **Node.js on Vercel Functions**: the API routes run next to the page, deploy on every push to `main`, and allow the 300 s a full agent run can need.
- **Claude Managed Agents** (`@anthropic-ai/sdk`): Anthropic runs the agent loop; the app defines each agent (model, prompt, tools) and handles the custom tools itself.
- **Vercel OIDC instead of an API key**: the app signs in to Claude through the course's federation rule (`lib/claude/client.ts`). No API key exists anywhere.
- **Supabase Postgres**: one table, `print_settings`, used only from the server with row-level security on. No Supabase Auth: the assignment needs no login.
- **Vitest** for test-first work, **fflate** for reading and writing 3MF zips.
- Out of scope on purpose: RAG, embeddings and pgvector (no embeddings model), plus the n8n extras (email, memory, Gmail, web tools).

## Where to look

| | |
|---|---|
| Assignment report (by grading criterion) | `docs/assignment-report.md` |
| Plan and design (Superpowers) | `docs/superpowers/specs/`, `docs/superpowers/plans/` |
| n8n vs app runs | `docs/compare-n8n.md` |
| Code review findings and fixes | `docs/review.md` |
| Front end design (Impeccable) | `docs/design-notes.md`, `PRODUCT.md`, `DESIGN.md` |
| SDK facts checked against the installed package | `docs/sdk-notes.md` |
| Agents | `lib/agents/` · tools `lib/tools/` · mesh code `lib/mesh/` · export `lib/export/` |
| Project rules | `CLAUDE.md` |

## Run it

```bash
npm install
npx vercel link && npx vercel env pull   # Claude sign-in variables (12-hour token)
# add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env.local (never committed)
npm test          # unit tests (124 pass; 2 live tests skip without LIVE=1)
npm run dev
npm run setup-agents   # only to create or update the managed agents
```

## Order of work (visible in the commit history)

1. Design and plan committed (`docs: design and plan`), then scaffold only (`chore: scaffold`).
2. Back end task by task, each test written first.
3. Live runs compared with n8n, then a whole-branch code review and its fixes.
4. Front end with Impeccable on the real back end, then a redesign after review.
5. Deploy to Vercel and test in a private browser window.
6. 3MF export added later in the same order: design, plan, tests, back end, button, review.

## Known limits

Listed in `docs/review.md`: no rate limiting on the public endpoints, the table shows everyone's rows, a closed tab does not cancel a running job, and only the job just run can be exported as a 3MF (uploads are not stored).
