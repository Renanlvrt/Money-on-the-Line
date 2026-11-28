// Persona seeds for mystery-patient calls. Every call combines these at random so the
// script, caller, objection and background are never the same twice. The OpenAI GPT model
// behind the ElevenLabs agent improvises the backstory live from these seeds.

export type EnvironmentId = "street" | "office" | "cafe" | "home";

/** One caller agent per environment, because ElevenLabs background_sound cannot be overridden per call. */
export const ENVIRONMENTS: Record<EnvironmentId, { label: string; preset: string | null; volume: number; context: string }> = {
  street: {
    label: "Walking in town", preset: "city", volume: 0.3,
    context: "You are walking down a busy street in town on your mobile, traffic and people around you. Once, early on, react to it briefly and naturally, e.g. 'sorry, bus just went past' or 'hang on, crossing the road', then carry on.",
  },
  office: {
    label: "On lunch break at work", preset: "office1", volume: 0.25,
    context: "You are on your lunch break at work, phoning from a corner of a busy open-plan office. Speak a little quieter. Once, react briefly, e.g. 'sorry, someone's just asked me something' or 'sorry, it's a bit noisy here', then carry on.",
  },
  cafe: {
    label: "In a cafe", preset: "restaurant", volume: 0.28,
    context: "You are sitting in a busy cafe with a coffee, phoning on your mobile, chatter and cups around you. Once, react briefly, e.g. 'sorry, it's loud in here, can you say that again?', then carry on.",
  },
  home: {
    label: "At home", preset: "city", volume: 0.1,
    context: "You are at home on the sofa with the window open, a bit of traffic outside, phoning on your mobile. Once, react briefly, e.g. 'sorry, just shutting the window', then carry on.",
  },
};

export interface Scenario {
  id: string;
  label: string;
  treatment: string;
  treatmentValueGBP: number;
  objection: string;
  firstMessage: string;
}

export const SCENARIOS: Scenario[] = [
  {
    id: "price_invisalign",
    label: "Price objection - Invisalign",
    treatment: "Invisalign clear aligners",
    treatmentValueGBP: 3500,
    objection: "It sounds expensive and you are not sure you can afford it in one go.",
    firstMessage: "Oh hi, yeah, um... I was just wondering about Invisalign? Like, how much it is roughly?",
  },
  {
    id: "competitor_implant",
    label: "Competitor quote - dental implant",
    treatment: "a single dental implant",
    treatmentValueGBP: 2500,
    objection: "Another practice in Newcastle quoted you about £600 less, so you want to know why you'd pay more here.",
    firstMessage: "Hiya, sorry, quick one... I'm looking at getting an implant and I'm just ringing round a few places?",
  },
  {
    id: "nervous_whitening",
    label: "Nervous patient - whitening & check-up",
    treatment: "teeth whitening and a check-up",
    treatmentValueGBP: 600,
    objection: "You are quite nervous about dentists and haven't been in years, and you're a bit embarrassed about it.",
    firstMessage: "Hi... erm, I haven't been to a dentist in ages, and I was thinking about whitening, but, um...",
  },
  {
    id: "urgent_pain",
    label: "Urgent - toothache, new patient",
    treatment: "an emergency appointment, then possibly a crown",
    treatmentValueGBP: 900,
    objection: "You are in pain and want to know if they can see you today or tomorrow, and how much it costs as you're not registered.",
    firstMessage: "Hi, sorry, I've got really bad toothache and I'm not registered anywhere... is there any chance you can see me?",
  },
];

export interface PersonaSeed {
  name: string;
  age: number;
  area: string;
  situation: string;
  speakingStyle: string;
  gender: "female" | "male";
}

export const PERSONA_SEEDS: PersonaSeed[] = [
  { name: "Alex", age: 24, area: "Durham city", situation: "works in a coffee shop in town, wants straighter teeth before graduating", speakingStyle: "relaxed, friendly, a bit hesitant about money", gender: "male" },
  { name: "Gemma", age: 34, area: "Chester-le-Street", situation: "mum of two, works part-time in a nursery", speakingStyle: "friendly, chatty, a bit rushed", gender: "female" },
  { name: "Dave", age: 52, area: "Stockton", situation: "self-employed electrician", speakingStyle: "direct, practical, slightly sceptical", gender: "male" },
  { name: "Priya", age: 27, area: "Durham city", situation: "junior accountant, wedding next summer", speakingStyle: "polite, organised, asks precise questions", gender: "female" },
  { name: "Liam", age: 22, area: "Gateshead", situation: "student working in a bar", speakingStyle: "casual, informal, a little unsure", gender: "male" },
  { name: "Margaret", age: 63, area: "Darlington", situation: "recently retired teacher", speakingStyle: "warm, careful, wants reassurance", gender: "female" },
  { name: "Tom", age: 41, area: "Sunderland", situation: "warehouse manager, busy dad", speakingStyle: "short sentences, a bit impatient", gender: "male" },
];

/** Voice roster: filled by scripts/setup-elevenlabs.ts (cloned + designed + remixed voices). */
export interface VoiceEntry {
  key: string;
  voiceId: string;
  kind: "clone" | "designed" | "remix" | "library";
  gender: "female" | "male";
  description: string;
}

export interface CallPlan {
  environment: EnvironmentId;
  scenario: Scenario;
  persona: PersonaSeed;
  focus: string;
  dynamicVariables: Record<string, string | number>;
}

function pick<T>(xs: T[], rng: () => number = Math.random): T {
  return xs[Math.floor(rng() * xs.length)];
}

/** Build the per-call plan. `focus` comes from the receptionist's weakest skill in the knowledge graph. */
export function planCall(opts: {
  practiceName: string;
  scenarioId?: string;
  environment?: EnvironmentId;
  focus?: string;
  personaName?: string;
  rng?: () => number;
}): CallPlan {
  const rng = opts.rng ?? Math.random;
  const scenario = SCENARIOS.find((s) => s.id === opts.scenarioId) ?? pick(SCENARIOS, rng);
  const persona = PERSONA_SEEDS.find((p) => p.name === opts.personaName) ?? pick(PERSONA_SEEDS, rng);
  const environment = opts.environment ?? pick(Object.keys(ENVIRONMENTS) as EnvironmentId[], rng);
  const focus = opts.focus ?? "asking for the booking";
  return {
    environment,
    scenario,
    persona,
    focus,
    dynamicVariables: {
      practice_name: opts.practiceName,
      persona_name: persona.name,
      persona_age: persona.age,
      persona_area: persona.area,
      persona_situation: persona.situation,
      speaking_style: persona.speakingStyle,
      treatment: scenario.treatment,
      objection: scenario.objection,
      environment_context: ENVIRONMENTS[environment].context,
      focus,
    },
  };
}

/** The fixed caller used on stage (founder's own consented voice clone). "Randomise" swaps it. */
export interface CallerChoice {
  personaName: string;
  voiceKey: string;
  scenarioId: string;
  environment: EnvironmentId;
}
export const DEMO_CALLER: CallerChoice = {
  personaName: "Alex",
  voiceKey: "clone_founder",
  scenarioId: "price_invisalign",
  environment: "street",
};
