# HANDOVER - briefing for a fresh session

Money on the Line: AI mystery-patient calls to private dental receptionists, scored /100, then lessons and AI mock calls, with a
per-receptionist skill graph. Hackathon build, hard deadline 19:00 on 2026-11-28. Read CLAUDE.md -> docs/PRD.md -> PROGRESS.md -> TASKS.md.
Everything ElevenLabs is config-as-code (`npm run el:setup`). IDs (non-secret) in `elevenlabs/state.json`; secrets only in `.env.local`.
Fastest way to see the system: `npx tsx scripts/check-agent.ts caller_street`, open `knowledge/receptionists/receptionist_sarah.md`.

## Current call work for Claude

The user wants one click on the laptop to ring a consenting friend's phone and connect the ElevenLabs voice. Zero Twilio spend and an audible response within one second are the priorities. The user accepts a browser call with an incoming call screen. Phone Link and virtual cables produced jerky sound, 3–4 seconds of audible delay, and later lost audio in both directions.

### Free demo route

- The [hosted ElevenLabs browser call](https://elevenlabs.io/app/talk-to?agent_id=agent_1901m8h9st2de70s4kvfrfzmpkqw) worked from the friend's phone. The user described the timing as perfect. Some provider-side turns exceeded a second, so treat this as subjective feedback.
- `node scripts/browser-call-server.mjs` serves separate host and guest links. The host clicks once to show an incoming call screen to the guest. The guest taps Answer and joins the same agent via WebRTC. Local smoke checks covered serving both pages and the SDK, plus start, answer and end signaling.
- The guest needs to open the HTTPS link first and keep the tab open. A tap on the guest page enables ringtone audio. The public link only carries signaling. Audio goes directly from the guest browser to ElevenLabs.
- The Cloudflare quick tunnel request timed out. LocalTunnel's first npm attempt failed certificate validation. A retry with the Windows trust store and a workspace npm cache was interrupted. Continue with an HTTPS tunnel or an approved deployment. The host public URL API currently accepts only `.trycloudflare.com`; update the allowlist if switching providers. Test the phone mic, both audio directions, the scorecard and the actual pause after each speaker stops.

### Twilio route

- The trial dashboard called the demo recipient using Twilio's stock speech recognition template. Read-only API checks confirmed the local account and recipient match that test. The account listed zero provisioned numbers and zero verified outbound caller IDs, and ElevenLabs listed zero imported phone numbers.
- [Twilio's trial guide](https://www.twilio.com/docs/usage/trials/try-out-voice#blocked-verbs) lists Stream as blocked on this trial. [The ElevenLabs native integration](https://elevenlabs.io/docs/eleven-agents/phone-numbers/twilio-integration/native-integration) requires an imported outbound number. A different webhook or tunnel does not lift the trial restriction.
- `app/api/call/route.ts` starts native outbound calls from localhost to the single configured demo destination, passing ElevenLabs persona and voice settings. `app/CallConsole.tsx` polls the conversation and opens the scorecard when it ends. `app/page.tsx` only exposes the Twilio option if `EL_PHONE_NUMBER_ID` is present. No live native call has been placed.
- The user exposed a Twilio Auth Token in chat. Have them rotate it in Twilio and update the local file before any future Twilio activation. If a supported account and number become available, set `TWILIO_PHONE_NUMBER` and run `npm run el:setup -- --only=phone`; then restart Next.js and test with the consented phone.

Preserve the existing worktree, including Phone Link changes and live-call updates in `knowledge/`. Review `git status` before staging. Keep the local tunnel binary, npm cache and environment files out of commits.
