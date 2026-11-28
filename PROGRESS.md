# PROGRESS (short-lived handoff; overwrite freely)

_Updated 2026-11-28 after reverting the WebRTC audio regression._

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
- The first WebRTC comparison failed audibility in both directions. Browser session is back on the previously working WebSocket transport; session API returns only its signed URL. A short live retest is pending.
- GreatUniHack reference uses direct Twilio → ElevenLabs call audio. The user confirmed that this Twilio account blocks at caller ID verification without payment, so it is out of scope for the free demo.

## Red / not started
- Direct Twilio route is blocked by the user's no-payment requirement. Do not ask for caller ID verification again.
- WebRTC is not usable for this demo until its audio route is diagnosed. Phone Link still needs manual Call and Transfer to PC steps. A WebSocket retest is pending.

## Next command
With `npm run dev` at http://localhost:3000, refresh the main page, then Call the receptionist → Phone Link Call + Transfer to PC → PC call is working — connect AI. Confirm both audio directions and transcript before any further latency tuning.
