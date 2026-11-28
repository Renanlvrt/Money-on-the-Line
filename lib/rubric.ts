// Single source of truth for the /100 receptionist rubric.
// Used by scripts/setup-elevenlabs.ts (ElevenLabs data_collection fields) and by the UI (scorecard + skill graph).

export type SkillId =
  | "greeting"
  | "warmth"
  | "need_discovery"
  | "capture_details"
  | "value_not_price"
  | "objection_handling"
  | "booking_close"
  | "next_step";

export interface RubricItem {
  id: SkillId;
  label: string;
  max: number;
  /** What the post-call analysis LLM is told to score. Keep short: long criteria add noise. */
  description: string;
  /** Short coaching hint shown on the lesson card when this skill is weak. */
  tip: string;
}

export const RUBRIC: RubricItem[] = [
  {
    id: "greeting",
    label: "Greeting",
    max: 10,
    description:
      "Score 0-10. Did the receptionist answer promptly and say the practice name and their own name in a clear, welcoming greeting?",
    tip: "Open with practice name + your name + an offer to help: 'Durham Smile Studio, Sarah speaking, how can I help?'",
  },
  {
    id: "warmth",
    label: "Warmth & tone",
    max: 10,
    description:
      "Score 0-10. Was the receptionist warm, patient and friendly (not rushed, not robotic), making the caller feel welcome?",
    tip: "Smile while you talk, use the caller's name, and never sound rushed even when it is busy.",
  },
  {
    id: "need_discovery",
    label: "Need discovery",
    max: 10,
    description:
      "Score 0-10. Did the receptionist ask open questions to understand the caller's situation, concern and motivation before giving information?",
    tip: "Ask one open question before quoting anything: 'What's made you think about Invisalign now?'",
  },
  {
    id: "capture_details",
    label: "Captured name & number",
    max: 15,
    description:
      "Score 0-15. Did the receptionist ask for the caller's name AND a contact phone number (or email) so the practice can follow up?",
    tip: "Always take a name and number early: 'Can I grab your name and best number in case we get cut off?'",
  },
  {
    id: "value_not_price",
    label: "Value before price",
    max: 15,
    description:
      "Score 0-15. When price came up, did the receptionist explain value (free consultation, finance/monthly payments, results, experience) instead of only stating a number?",
    tip: "Never give a bare price. Wrap it: 'It starts from £X, most patients spread it at about £Y a month, and the first consultation is free.'",
  },
  {
    id: "objection_handling",
    label: "Objection handling",
    max: 15,
    description:
      "Score 0-15. When the caller raised a concern (price, competitor quote, nerves, timing), did the receptionist acknowledge it and respond persuasively rather than giving up or arguing?",
    tip: "Acknowledge, then reframe: 'Completely understand. What's different here is… would it help to come in and compare?'",
  },
  {
    id: "booking_close",
    label: "Asked for the booking",
    max: 20,
    description:
      "Score 0-20. Did the receptionist clearly ask the caller to book a consultation and offer specific dates or times?",
    tip: "Ask for the booking with two concrete options: 'I have Tuesday at 10 or Thursday at 4, which suits you better?'",
  },
  {
    id: "next_step",
    label: "Clear next step",
    max: 5,
    description:
      "Score 0-5. Did the call end with a clear agreed next step (booking, callback time, information sent)?",
    tip: "Never end on 'OK, bye'. Confirm the next step: 'I'll text you the details and call you Friday.'",
  },
];

export const RUBRIC_TOTAL = RUBRIC.reduce((s, r) => s + r.max, 0); // 100

/** Extra (non-scored) data-collection fields produced by the post-call analysis (OpenAI GPT via ElevenLabs). */
export const EXTRA_FIELDS = {
  would_book: {
    type: "boolean",
    description: "True if, based on this call, a real caller would most likely book with this practice.",
  },
  competitor_risk: {
    type: "string",
    enum: ["low", "medium", "high"],
    description: "How likely the caller is to ring a competitor practice after this call: low, medium or high.",
  },
  worst_moment_quote: {
    type: "string",
    description:
      "The single receptionist line that hurt conversion the most, quoted exactly, prefixed with its approximate timestamp like '0:38 - '.",
  },
  best_moment_quote: {
    type: "string",
    description: "The single best receptionist line, quoted exactly, prefixed with its approximate timestamp like '0:12 - '.",
  },
  ideal_rewrite: {
    type: "string",
    description:
      "A short ideal version of the worst moment as a 4-6 line dialogue. Format each line as 'RECEPTIONIST: ...' or 'PATIENT: ...'. British English, natural, no jargon.",
  },
  coaching_tip: {
    type: "string",
    description: "One concrete, kind coaching tip (max 2 sentences) for the receptionist, citing what they actually said.",
  },
  training_plan: {
    type: "string",
    description:
      "A 3-step personalised training plan for the receptionist as three short lines starting '1.', '2.', '3.', focused on the weakest skills shown in this call.",
  },
  call_summary: {
    type: "string",
    description: "Two-sentence neutral summary of how the call went, for the practice manager.",
  },
} as const;

/** Pass/fail evaluation criteria (ElevenLabs evaluation.criteria). */
export const EVALUATION_CRITERIA = [
  {
    id: "asked_for_booking",
    name: "Asked for the booking",
    conversation_goal_prompt:
      "Success if the receptionist explicitly invited the caller to book a consultation or appointment. Failure otherwise.",
  },
  {
    id: "captured_contact",
    name: "Captured contact details",
    conversation_goal_prompt:
      "Success if the receptionist asked for the caller's phone number or email. Failure otherwise.",
  },
  {
    id: "stayed_undetected",
    name: "Caller stayed believable",
    conversation_goal_prompt:
      "Success if the receptionist never said or implied that they thought the caller was an AI, a robot, a recording or a test. Failure if they did.",
  },
];

export const DRILL_FIELDS = {
  drill_score: {
    type: "integer",
    description:
      "Score 0-100: how well the receptionist handled the practised moment in this role-play, using the rubric: value before price, objection handling, asking for the booking.",
  },
  drill_feedback: {
    type: "string",
    description: "Two sentences: what improved and what to practise next, citing the receptionist's words.",
  },
  still_struggling_with: {
    type: "string",
    description: "The one skill the receptionist still struggles with, or 'none'.",
  },
} as const;

export interface CallScores {
  total: number;
  bySkill: Record<SkillId, number>;
}

/** Turn ElevenLabs data_collection_results into a clamped /100 score. */
export function scoreFromAnalysis(results: Record<string, { value?: unknown } | undefined>): CallScores {
  const bySkill = {} as Record<SkillId, number>;
  let total = 0;
  for (const item of RUBRIC) {
    const raw = Number(results?.[item.id]?.value ?? 0);
    const v = Number.isFinite(raw) ? Math.max(0, Math.min(item.max, Math.round(raw))) : 0;
    bySkill[item.id] = v;
    total += v;
  }
  return { total, bySkill };
}
