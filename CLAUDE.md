# Print Master (MPD 442, Assignment 5)

Upload a 3D model (STL, OBJ, 3MF). Code measures it, a Reader agent judges it, a Settings agent recommends slicer settings, and the Print Master agent checks the result, saves one row and replies in 3 to 5 lines.

## Stack
TypeScript, Next.js (App Router), Node runtime on Vercel Functions, Tailwind, Supabase Postgres (one table, server side only), Vitest, `fflate`. Claude Managed Agents through `@anthropic-ai/sdk`.

## Layout
`app/api/chat` SSE route · `lib/mesh` parsers and measuring · `lib/tools` custom-tool handlers · `lib/claude` client and `runSession` · `lib/agents` agent definitions · `lib/db` Supabase · `scripts/setup-agents.ts` · `config/agents.json` · `docs/` design, plan, n8n comparison · `tests/{unit,fixtures,golden}`.

## Commands
`npm test` (Vitest) · `npm run dev` · `npm run build` · `npm run lint`

## Rules (never break)
- No RAG, embeddings or pgvector.
- No API key anywhere. Never read or set `ANTHROPIC_API_KEY`. Every client comes from `createClaudeClient()` in `lib/claude/client.ts`.
- Secrets only in `.env.local` and Vercel env vars. Never commit them.
- Do not touch the Vercel team slug `adhillon317` or the three existing `ANTHROPIC_*` env vars.
- Models: Print Master `claude-opus-5-5`; Reader `claude-haiku-5-5`; Settings `claude-sonnet-5-5`.
- Build volume 256 mm cube; supports required when overhang area > 5% or max overhang > 45 degrees.
- Material and color default to white PLA when missing.
- Upload limit 4 MB. Route: Node runtime, `maxDuration = 300`, internal deadline 240 s.
- Test first for all back-end code (red, green, refactor). No front-end code until every back-end task is committed with passing tests; then use Impeccable.
- `docs/` must not be git-ignored. Plan and design live in `docs/superpowers/`.
