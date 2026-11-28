# PROGRESS (short-lived handoff; overwrite freely)

_Updated 2026-11-28 after latency diagnosis and WebRTC implementation._

## Green
- Repo cloned, Next.js 16 scaffolded, deps: `@elevenlabs/react`, `@elevenlabs/elevenlabs-js`, `tsx`, `dotenv`.
- `.env.local` has ELEVENLABS_API_KEY (Creator tier, ~61k credits left at 14:40). Agent IDs written by `el:setup`.
- ElevenLabs: knowledge base + 5 agents created and verified (`npx tsx scripts/check-agent.ts caller_street`).
- Knowledge graph seeded (`npm run seed:graph`), markdown views in `knowledge/receptionists/`.
- Docs + skills in place.
- Phone Link PC call works with normal laptop mic/speakers. Live cable test confirmed receptionist audio on CABLE Output and test voice on Hi-Fi Cable Input; friend confirmed hearing it.
- Main call screen now establishes PC audio in normal mode, then offers a button to switch to cables and join the AI. `npm run typecheck` and `npm run lint` pass.
- Several main-page AI sessions completed with transcription and scorecards; the friend clearly heard the AI. The user reported 3–4 seconds of perceived delay and jerky playback.
- ElevenLabs server turn metrics on a tuned comparison call were 1.91 seconds for the first response and about 0.85 seconds for the next two. The remaining perceived delay likely lies in the browser/Windows/Phone Link audio path, but this is not yet isolated.
- Browser session now tries WebRTC and shows the active transport; WebSocket remains a connection fallback. The WebRTC audio quality comparison is pending.
- GreatUniHack reference uses direct Twilio → ElevenLabs call audio. Twilio confirmed this account has no rented number and no verified caller IDs. A verified personal number can serve as outbound caller ID, but trial calls also need the friend's destination number verified.

## Red / not started
- Direct Twilio call route is pending SMS verification of both the owner's caller ID and friend's destination number. The Twilio account is active trial and has no verified caller IDs. The existing ElevenLabs phone-number import script requires a rented number and is not suitable for the personal caller-ID route.
- Live WebRTC test is pending. Phone Link still needs manual Call and Transfer to PC steps.

## Next command
With `npm run dev` at http://localhost:3000, use the main page: Call the receptionist → Phone Link Call + Transfer to PC → PC call is working — connect AI. Confirm the displayed audio transport and compare audible delay/jerkiness with the prior call.
