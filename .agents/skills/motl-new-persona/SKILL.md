---
name: motl-new-persona
description: Use when adding or changing a mystery-patient persona, scenario, background environment or voice. Keeps personas fictional, realistic and matched to voice gender.
---

# Add a persona, scenario, environment or voice

- **Persona** (`lib/personas.ts` `PERSONA_SEEDS`): fictional first name, age, North East town, life situation, speaking style, gender. No real people.
- **Scenario** (`SCENARIOS`): treatment, realistic GBP value (check `knowledge/practice.md`), one objection, and a short hesitant
  `firstMessage` with a filler ("Oh hi, yeah, um..."). First messages are overridden per call, so they can be specific.
- **Environment** (`ENVIRONMENTS`): needs a preset from `office1|office2|restaurant|city|typing` (custom beds are not supported, D6).
  Adding one means a new agent: add `EL_AGENT_CALLER_<ENV>` and run `npm run el:setup -- --only=agents`.
- **Voice** (`elevenlabs/voices.json`): clones need consent and `recordings/<key>.mp3`; designed voices need a rich description
  (age, region, accent, pace, "speaking on a mobile phone", "very realistic everyday voice"). Run `npm run el:setup -- --only=voices`.
- The persona's gender must match the gender of the voice picked for the call.
- Prompt variables available to the caller: practice_name, persona_name, persona_age, persona_area, persona_situation, speaking_style,
  treatment, objection, environment_context, focus. New variables must also be added as placeholders in `callerPayload()`.
