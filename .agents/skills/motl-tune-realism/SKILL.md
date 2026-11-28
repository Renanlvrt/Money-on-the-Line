---
name: motl-tune-realism
description: Use when a caller sounds robotic, gets detected as AI, talks over the receptionist or pauses too long, or when the user asks to make calls more human-like. Lists every knob and the test loop.
---

# Make the caller sound like a real person

## Knobs (in order of impact)
1. **Voice source:** a consented IVC clone recorded as *casual phone talk* (2-3 min, quiet room, ums and laughs, not reading) beats any
   library voice. Then Voice Design personas, then remixes. Professional Voice Clone only with 30+ min of audio.
2. **Prompt** (`elevenlabs/prompts/caller.md`): short turns, one question at a time, fillers sometimes (not every turn), regional phrasing,
   no jargon, no chatbot phrases, imperfect memory, reacts before answering. Expressive tags sparingly: [laughs], [sighs], [hesitates].
3. **TTS** (`callerPayload` in `scripts/setup-elevenlabs.ts`): `eleven_v4_turbo`, `expressive_mode: true`, stability 0.3-0.45
   (lower = more variable), similarity 0.8.
4. **Turn-taking:** `turn_eagerness: patient` (does not jump in), `speculative_turn: true` (lower latency), soft timeout 2-3 s with
   randomised fillers ("Erm...", "Sorry, one sec...") so LLM latency never sounds like a dead line.
5. **LLM latency:** the fastest OpenAI model that stays in character (`CALLER_LLM` env, default `gpt-6-luna`). Re-check with `npm run el:llms`.
6. **Background:** preset at volume 0.08-0.15 per environment. Too loud sounds suspicious.
7. **Phone line:** 8 kHz telephony hides artefacts; always test realism on a real phone, not only in the browser.

## Test loop
Run 3 calls (`motl-run-test-call`) with different scenarios. After each, check the evaluation `stayed_undetected` and listen to the
recording for overlaps, long gaps, repeated fillers and over-polite phrasing. Change ONE knob, push with
`npm run el:setup -- --only=agents`, repeat. Log what worked or failed in `docs/DECISIONS.md`.

## Never
Remove the honesty guardrail (CLAUDE.md rule 3), use real people's names or numbers, or clone a voice without consent.
