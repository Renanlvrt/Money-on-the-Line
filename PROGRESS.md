# PROGRESS (short-lived handoff; overwrite freely)

_Last session: 2026-11-28 ~14:45, setup session._

## Green
- Repo cloned, Next.js 16 scaffolded, deps: `@elevenlabs/react`, `@elevenlabs/elevenlabs-js`, `tsx`, `dotenv`.
- `.env.local` has ELEVENLABS_API_KEY (Creator tier, ~61k credits left at 14:40). Agent IDs written by `el:setup`.
- ElevenLabs: knowledge base + 5 agents created and verified (`npx tsx scripts/check-agent.ts caller_street`).
- Knowledge graph seeded (`npm run seed:graph`), markdown views in `knowledge/receptionists/`.
- Docs + skills in place.

## Red / not started
- No voices yet: agents use the default ElevenLabs voice. Need `recordings/clone_founder.mp3`, `recordings/clone_teammate.mp3` (consented), then `npm run el:setup -- --only=voices` and `--only=agents`.
- Twilio trial not set up: fill TWILIO_* + DEMO_TARGET_NUMBER, then `npm run el:setup -- --only=phone`.
- No UI / API routes yet (see TASKS.md).

## Next command
`npm run dev`, then build `app/api/call/route.ts` (TASKS.md B1).
