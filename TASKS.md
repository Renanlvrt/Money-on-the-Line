# TASKS (tick, never delete)

## Setup
- [x] S1 Clone repo, scaffold Next.js, install SDKs
- [x] S2 Docs: CLAUDE.md, AGENTS.md, PRD, ELEVENLABS.md, DECISIONS, PROGRESS, HANDOVER
- [x] S3 Skills: official elevenlabs-* + motl-* project skills with .claude wrappers
- [x] S4 Knowledge graph: lib/graph.ts, seed, markdown view
- [x] S5 ElevenLabs config-as-code: rubric, personas, prompts, setup script, 5 agents, KB
- [ ] S6 Voices: record 2 clones (consent), design 4, remix 2 -> re-push agents
- [ ] S7 Twilio trial + verified number + import (`--only=phone`)
  - Blocked for this demo: user's account requires payment at caller ID verification; use the free Phone Link route.

## Build (demo path first)
- [ ] B1 `app/api/call/route.ts` outbound call (planCall + voice by gender + AMD)
- [ ] B2 `app/api/conversation/[id]/route.ts` poll status/transcript/analysis; `/audio` proxy
- [ ] B3 Launch page + call status page
- [ ] B4 Scorecard page (/100, bars, quotes, £ at risk, recording) + recordCall() into graph
- [ ] B5 `app/api/signed-url` + drill page (`@elevenlabs/react`), drill score -> graph
- [ ] B6 Lesson page + `app/api/ideal` (Text to Dialogue)
- [ ] B7 Dashboard: skill graph, trend, plan, upsell alert, next focus
- [ ] B8 Record backup video, deploy to Vercel, Devpost
