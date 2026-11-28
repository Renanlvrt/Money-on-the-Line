# CLAUDE.md - Money on the Line

You are one of several agents (Claude Code sessions, Codex, others) building Money on the Line, sometimes in parallel.
You have no memory of previous sessions. These files are your memory.

## Read in this order, every session
1. `CLAUDE.md` (this file): rules.
2. `docs/PRD.md`: what we build, rubric, pricing, MVP scope, demo script.
3. `PROGRESS.md`: what is green/red right now and the exact next step.
4. `TASKS.md`: the build checklist (tick items, never delete history).
5. `AGENTS.md`: workflows (mystery call, lesson + mock call, re-test, maintenance + upsell).
6. `docs/ELEVENLABS.md`: every ElevenLabs feature we use, where and why.
Fresh session after a break: read `HANDOVER.md` too.

## What Money on the Line is
Hackathon project (Entrepreneurs Durham Build Day 2, hard deadline 19:00, 2026-11-28). AI "mystery patients" phone private dental
practices (Durham / North East first) at quiet times, with a new persona, voice, background and script every time. Each call is scored
/100 on patient experience and conversion (would this caller book or ring a competitor?). The receptionist gets a lesson card,
"how it should have gone" audio, and self-triggered AI mock calls; an unannounced re-test shows improvement. A per-receptionist
**skill knowledge graph** (`knowledge/graph.json`) tracks mastery and picks the focus of the next mystery call.
"Line" = the phone line, and the practice's money is on the line.

## Hard rules
1. **Consent first.** No call to any real business without a signed agreement. The practice manager tells staff "test calls happen this term";
   staff are never told which call. Never cold-call. Demo calls go only to team members' verified phones.
2. **Never book a real slot, never give or collect real personal data.** Personas use fictional names and the fictional number in the prompt.
   The demo practice "Durham Smile Studio" is fictional; seeded calls are tagged `seeded: true`.
3. **Honesty guardrail.** The caller never claims to be human and never denies being an AI. If seriously asked, it says it is an authorised
   training call and ends politely (`elevenlabs/prompts/caller.md`). Do not remove this guardrail.
4. **Secrets.** `ELEVENLABS_API_KEY` and Twilio credentials live only in `.env.local` (gitignored). Never print, log, commit or send them anywhere.
   The key never reaches the browser: browser sessions use server-issued signed URLs (pattern reused from an earlier private project).
5. **Voice clones need consent** from the person whose voice it is. Recordings live in `recordings/` (gitignored, never commit).
6. **ElevenLabs is config-as-code.** Change agents by editing `lib/rubric.ts`, `lib/personas.ts`, `elevenlabs/prompts/*.md`, `elevenlabs/voices.json`
   and running `npm run el:setup -- --only=agents`. Do not hand-edit agents in the dashboard without porting the change back here.
7. **LLM = OpenAI via ElevenLabs only.** No separate OpenAI key. Agent LLM and analysis LLM are OpenAI GPT models chosen by `el:setup`.
8. **Next.js 16 has breaking changes.** Read `node_modules/next/dist/docs/` for the API you touch before writing code (see AGENTS.md block).
9. **Demo-critical paths first.** Real outbound call -> scorecard -> lesson/drill must always work. Feature freeze 18:15. If behind, cut dashboard polish,
   then ideal-call audio; never the call, the scorecard or the drill.
10. **Record decisions.** Append to `docs/DECISIONS.md` (D-entries, never rewrite; supersede instead). Update `PROGRESS.md` before you stop.
11. **Small commits, often.** `area: what` messages. No AI attribution lines. Inspect staged files for secrets/recordings before every commit.

## Reusable skills
Real skills live in `.agents/skills/<name>/SKILL.md` (vendor-neutral); `.claude/skills/<name>/SKILL.md` are thin wrappers.
- [motl-run-test-call](.agents/skills/motl-run-test-call/SKILL.md): place a real outbound mystery call to a verified phone and check the scorecard.
- [motl-new-persona](.agents/skills/motl-new-persona/SKILL.md): add a persona, scenario, environment or voice without breaking realism.
- [motl-tune-realism](.agents/skills/motl-tune-realism/SKILL.md): checklist and knobs for making the caller indistinguishable from a human.
- [motl-update-graph](.agents/skills/motl-update-graph/SKILL.md): write scored calls into the skill graph and regenerate the markdown view.
- [motl-skill-maintenance](.agents/skills/motl-skill-maintenance/SKILL.md): how to add/improve skills without duplicates or secrets.
- `elevenlabs-*` (official ElevenLabs skills, MIT, copied from github.com/elevenlabs/skills): agents, text-to-speech, speech-to-text,
  sound-effects, music, voice-changer, voice-isolator, dubbing, realtime, speech-engine. Read `elevenlabs-agents` before touching agent config.

## Commands
```
npm run dev                         # Next.js app on http://localhost:3000
npm run typecheck && npm run lint
npm run seed:graph                  # reset knowledge/graph.json with fictional demo history
npm run el:llms                     # list OpenAI models available to ElevenLabs agents (read-only)
npm run el:setup                    # create/update voices, knowledge base, agents, phone (idempotent, uses credits)
npm run el:setup -- --only=agents   # push prompt/rubric changes to the 5 agents
npm run el:setup -- --dry-run       # print payloads only
npx tsx scripts/check-agent.ts caller_street   # show what ElevenLabs stored for one agent
```

## Definition of done (per task)
`npm run typecheck && npm run lint` clean · the demo path still works end to end (`motl-run-test-call`) · `PROGRESS.md` + `docs/DECISIONS.md` updated · committed.

## When you are cut off or finishing
Update `PROGRESS.md`: what is green/red, what you were in the middle of, the exact next command. Commit including WIP.
