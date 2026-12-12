# Assignment 5 report: Print Master, from n8n to code

MPD 442, Applied AI for Product Builders · Azad Dhillon · 2026-12-11

**Live app:** https://mpd442-assignment-5.vercel.app/
**Repo:** https://github.com/adhillon317/mpd442-assignment-5

Print Master, the Assignment 3 n8n agent team, now runs as a Next.js app on Vercel with three Claude Managed Agents. A customer uploads an STL, OBJ or 3MF model and names a material. Code measures the model, a Reader agent judges it, a Settings agent recommends slicer settings, and the Print Master agent checks them, saves one row and replies in 3 to 5 lines. A finished job can be downloaded as a 3MF that carries the model and its settings.

This report follows the five things the assignment grades. Each section gives the evidence and where to find it.

```mermaid
flowchart LR
  U[Upload model<br/>STL, OBJ or 3MF] --> M[Measure<br/>code, no AI]
  M --> PM[Print Master<br/>claude-opus-5-5]
  PM -->|1| R[Reader<br/>claude-haiku-5-5]
  PM -->|2| S[Settings<br/>claude-sonnet-5-5]
  PM -->|3| DB[(Save one row<br/>Supabase)]
  PM --> Y[Reply<br/>3 to 5 lines]
  R -. REJECT stops here .-> Y
```

---

## 1. You planned first

The design and the plan were written with Superpowers Brainstorming and Writing Plans, approved, and committed before any scaffold or feature code.

| Planning document | Path |
|---|---|
| Port design (intent, scope, approaches, agents and models, order flow, guardrails, testing) | `docs/superpowers/specs/2026-12-11-print-master-port-design.md` |
| Port plan (14 test-first tasks, global constraints, review focus) | `docs/superpowers/plans/2026-12-11-print-master-port.md` |
| 3MF export design (added later, same process) | `docs/superpowers/specs/2026-12-11-3mf-export-design.md` |
| 3MF export plan | `docs/superpowers/plans/2026-12-11-3mf-export.md` |

**Commit history shows planning and scaffolding before features:**

| Order | Commit | What it holds |
|---|---|---|
| 1 | `97dc988 Initial commit` | Empty repo |
| 2 | `545976d docs: design and plan` | The design and the plan, nothing else |
| 3 | `f015305 chore: scaffold` | Next.js template, `CLAUDE.md`, `.env.example`, Vitest with a smoke test; no features |
| 4 on | `feat: stl parser`, `feat: obj parser`, `feat: 3mf parser` … | Features, one task per commit |

`docs/` is tracked and not git-ignored. The lean `CLAUDE.md` holds the stack, layout, commands and working rules, including test-first.

**Approaches considered** (from the design): one managed agent doing everything (rejected: no sub-agents), **three managed agents mirroring n8n (chosen)**, or a fixed Node pipeline with no deciding agent (rejected: not really an agent). Scope decisions: no RAG, no login, none of the n8n extras (email, memory, Gmail, web tools).

## 2. A back end that works and is tested

**Ported as code and as Claude Managed Agents.** Each agent is defined in `lib/agents/` (model, system prompt, tools) and created on Anthropic by `scripts/setup-agents.ts`; their ids are in `config/agents.json`. Print Master's custom tools are handled by our code in `lib/tools/`. Sign-in uses Vercel OIDC; no API key exists anywhere.

| Agent | Model | Why this model | Tools |
|---|---|---|---|
| Print Master | `claude-opus-5-5` | Plans the order, delegates, checks the helpers against the measurements, writes the reply | `reader`, `settings`, `save_settings` |
| Reader | `claude-haiku-5-5` | Turns measured numbers into a verdict: a simple, fast job | none |
| Settings | `claude-sonnet-5-5` | Settings decide print quality; moved up from Haiku during review, with each helper run once per request to hold cost | none |

**Rules enforced in code, not only in prompts:** 256 mm build volume (too-large models rejected before any agent runs), supports when overhang area > 5% or max overhang > 45°, white PLA default, temperature ranges per material, 10–300 mm/s speed, one row per order, 6 tool calls per turn, 240 s deadline, 50-cent budget per session, and a "We ran out of money" screen when the API budget is gone.

**Tests pass:** `npm test` → 17 files, **124 passed**, 2 live-only skipped (they need `LIVE=1`). Lint and `next build` are clean. Every back-end task was written test-first: failing test, then code, then commit.

**Tested by hand and compared with n8n:** `docs/compare-n8n.md` records live runs through the real route (cube, two-body slab, the n8n vase) and the n8n prototype's result for the same vase. The vase measured 95.8 x 95.43 x 152.15 mm in both.

**Reviewed:** a fresh whole-branch code review found real issues (3MF zip bomb, size and fit not enforced in code, no deadline on a hung stream). Each was fixed test-first; see `docs/review.md`.

## 3. A front end built after the back end

- The first front-end commit (`5077a9f feat: front end (Impeccable, Operate mode)`) came after every back-end task was committed and green.
- Designed with **Impeccable** in Operate mode: `PRODUCT.md`, `DESIGN.md`, `.impeccable/`, and `docs/design-notes.md`. The first design was judged too plain, so it was replaced by the "Job Traveler": a shop routing sheet where each step (Measure, Read, Choose settings, Save) is stamped as it finishes. The Impeccable finish reviewer passed it after three rounds.
- It uses the **real back end**: `POST /api/chat` (live progress stream), `GET /api/settings` (the saved-rows table) and `POST /api/export` (3MF download). No sample data.

## 4. A working app on Vercel

- **URL:** https://mpd442-assignment-5.vercel.app/ — Production builds from `main` on every push.
- **Private-window test:** in a fresh browser with no cookies or sign-ins, a 20 mm cube in black PETG ran end to end in 14 s: all four steps stamped OK, verdict Printable, one row saved, and the 3MF download carried the same settings.
- **It does what the plan says:** measure in code, three agents on their planned models, rules enforced, one row saved, a 3 to 5 line reply.
- **Secrets:** Claude sign-in variables and Supabase keys live only in Vercel's environment variables and a local `.env.local` that is git-ignored.

## 5. You can explain it

**What was built:** see the diagram above and `README.md` (how it works, agents and models, where to look, how to run it, known limits).

**Why this stack:**
- TypeScript, Next.js, React and Tailwind: the course's recommended stack; one repo holds the page and the API routes.
- Node on Vercel Functions: deploys on every push and allows the 300 s a full agent run can need.
- Claude Managed Agents: Anthropic runs the agent loop; the app defines each agent and runs the custom tools itself, like the AI Agent node and its tools in n8n.
- Supabase Postgres: one table, server-only with row-level security on, replacing the n8n data table. No Supabase Auth because the app needs no login.
- Vitest for test-first work; `fflate` to read and write 3MF zips.

**Known limits** (`docs/review.md`): no rate limiting on the public endpoints, the table shows everyone's rows, a closed tab does not cancel a running job, and only the job just run can be exported as a 3MF.

**Reflection** *(in Azad's words)*

*What surprised me.* What surprised me most was how easily most things translate into code. It really solidifies that code truly is a "language", and that meaning in one mode can be transferred to meaning in another mode, which is fascinating to think about: human thought turns into code, the code ultimately turns into binary, and that becomes a computer's output.

*Where planning helped.* Planning saved me because I could take the existing idea from a previous assignment and apply it here. I could then ask AI to make the fixes needed to apply what I needed and wanted, and get the outcome I was after.

*What I would do differently.* Next time I would add storage, so you can see and save your past work. I would also add a visual viewer of the file while its settings are being made, so it looks like a proper slicer.

*What I would tell a classmate.* Having models ask other models for advice, guidance or support is a genuine game changer, and it is a technique I will be using in my future development projects.
