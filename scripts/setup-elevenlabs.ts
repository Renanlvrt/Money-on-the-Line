/* eslint-disable @typescript-eslint/no-explicit-any -- untyped ElevenLabs REST responses in a dev script */
// ElevenLabs config-as-code for Money on the Line.
// Ported from an earlier private project (agent-creation script) and extended:
// voices (IVC clones, Voice Design, Voice Remix), knowledge base, 4 caller agents (one per background
// environment), 1 drill-coach agent, post-call analysis (data collection + evaluation), OpenAI GPT LLM,
// per-call overrides, optional Twilio number import.
//
// Idempotent: IDs are kept in elevenlabs/state.json (non-secret). Existing agents are UPDATED, not duplicated.
// Usage:
//   npm run el:setup                 # everything that is possible with the current .env.local + recordings
//   npm run el:setup -- --only=llms  # just list OpenAI models available to agents
//   npm run el:setup -- --only=voices|kb|agents|phone
//   npm run el:setup -- --dry-run    # print payloads, call nothing that costs credits

import { config } from "dotenv";
import { promises as fs, existsSync } from "node:fs";
import path from "node:path";
import { RUBRIC, EXTRA_FIELDS, EVALUATION_CRITERIA, DRILL_FIELDS } from "../lib/rubric";
import { ENVIRONMENTS, type EnvironmentId } from "../lib/personas";

config({ path: ".env.local" });

const API = "https://api.elevenlabs.io";
const KEY = process.env.ELEVENLABS_API_KEY ?? "";
const args = new Map(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, "").split("="); return [k, v ?? "true"]; }));
const ONLY = args.get("only") ?? "all";
const DRY = args.has("dry-run");
const STATE_PATH = path.join("elevenlabs", "state.json");

// Preferred OpenAI models for live voice (fast first). Verified against /v1/convai/llm/list at run time.
const CALLER_LLM_PREFS = (process.env.CALLER_LLM ?? "gpt-6-luna,gpt-5.6-luna,gpt-5.4-mini,gpt-5-mini").split(",");
const ANALYSIS_LLM_PREFS = (process.env.ANALYSIS_LLM ?? "gpt-6.1-sol,gpt-6-sol,gpt-5.5,gpt-5.4,gpt-5.4-mini,gpt-5-mini,gpt-4.1").split(",");
const TTS_MODEL = process.env.TTS_MODEL ?? "eleven_v4_turbo"; // most expressive real-time model; expressive_mode on
const FALLBACK_VOICE = "cjVigY5qzO86Huf0OWal"; // ElevenLabs default agent voice, only until our own voices exist

type State = {
  llm?: { caller: string; analysis: string };
  voices: Record<string, { voiceId: string; kind: string; gender: string }>;
  knowledgeBase?: { id: string; name: string };
  agents: Record<string, string>; // caller_street, caller_office, caller_cafe, caller_home, drill
  phoneNumberId?: string;
};

async function loadState(): Promise<State> {
  try { return JSON.parse(await fs.readFile(STATE_PATH, "utf-8")); } catch { return { voices: {}, agents: {} }; }
}
async function saveState(s: State) { await fs.writeFile(STATE_PATH, JSON.stringify(s, null, 2) + "\n", "utf-8"); }

async function el(method: string, url: string, body?: unknown, isForm = false): Promise<any> {
  if (DRY && method !== "GET") { console.log(`[dry-run] ${method} ${url}`, isForm ? "(multipart)" : JSON.stringify(body).slice(0, 400)); return {}; }
  const res = await fetch(API + url, {
    method,
    headers: { "xi-api-key": KEY, ...(isForm ? {} : body ? { "Content-Type": "application/json" } : {}) },
    body: isForm ? (body as FormData) : body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) {
    const hint = { 401: "API key rejected", 403: "key lacks permission for this feature", 404: "not found", 422: "payload rejected (see detail)", 429: "quota/rate limit" }[res.status] ?? "";
    throw new Error(`ElevenLabs ${method} ${url} -> HTTP ${res.status} ${hint}: ${text.slice(0, 600)}`);
  }
  return text ? JSON.parse(text) : {};
}

// ---------- LLMs ----------
async function pickLlms(state: State) {
  let available: string[] = [];
  try {
    const r = await el("GET", "/v1/convai/llm/list");
    const list: any[] = r.llms ?? r.models ?? (Array.isArray(r) ? r : []);
    available = list.map((m) => (typeof m === "string" ? m : m.llm ?? m.id ?? m.name)).filter(Boolean);
  } catch (e) { console.warn("Could not list LLMs, using preferences as-is:", (e as Error).message); }
  const choose = (prefs: string[]) => prefs.find((p) => available.length === 0 || available.includes(p)) ?? prefs[0];
  state.llm = { caller: choose(CALLER_LLM_PREFS), analysis: choose(ANALYSIS_LLM_PREFS) };
  console.log("OpenAI models available to agents:", available.filter((m) => m.startsWith("gpt")).join(", ") || "(list unavailable)");
  console.log("Chosen LLMs:", state.llm);
}

// ---------- Voices ----------
async function designVoice(description: string, previewText: string, remixFrom?: string): Promise<string | undefined> {
  const url = remixFrom ? `/v1/text-to-voice/${remixFrom}/remix` : "/v1/text-to-voice/design";
  const body: Record<string, unknown> = { voice_description: description, text: previewText };
  if (!remixFrom) body.model_id = "eleven_ttv_v3";
  const r = await el("POST", url, body);
  return r.previews?.[0]?.generated_voice_id;
}

async function setupVoices(state: State) {
  const recipe = JSON.parse(await fs.readFile(path.join("elevenlabs", "voices.json"), "utf-8"));
  for (const c of recipe.clones) {
    if (state.voices[c.key]) continue;
    if (!existsSync(c.file)) { console.log(`- skip clone ${c.key}: record ${c.file} first (2-3 min casual phone-style speech, with consent)`); continue; }
    const form = new FormData();
    form.append("name", `MOTL ${c.key}`);
    form.append("remove_background_noise", "true");
    form.append("description", c.description);
    form.append("files", new Blob([await fs.readFile(c.file)]), path.basename(c.file));
    try {
      const r = await el("POST", "/v1/voices/add", form, true);
      if (r.voice_id) state.voices[c.key] = { voiceId: r.voice_id, kind: "clone", gender: c.gender };
      console.log(`+ clone ${c.key}`, r.voice_id ?? "");
    } catch (e) {
      console.warn(`- clone ${c.key} failed (cloning needs a Full seat on the key's workspace):`, (e as Error).message.slice(0, 220));
    }
  }
  for (const d of recipe.designed) {
    if (state.voices[d.key]) continue;
    const gen = await designVoice(d.description, recipe.preview_text);
    if (!gen) { console.log(`- design ${d.key}: no preview returned`); continue; }
    const r = await el("POST", "/v1/text-to-voice", { voice_name: `MOTL ${d.key}`, voice_description: d.description, generated_voice_id: gen });
    if (r.voice_id) state.voices[d.key] = { voiceId: r.voice_id, kind: "designed", gender: d.gender };
    console.log(`+ designed ${d.key}`, r.voice_id ?? "");
  }
  for (const m of recipe.remixes) {
    if (state.voices[m.key] || !state.voices[m.from]) continue;
    try {
      const gen = await designVoice(m.description, recipe.preview_text, state.voices[m.from].voiceId);
      if (!gen) continue;
      const r = await el("POST", "/v1/text-to-voice", { voice_name: `MOTL ${m.key}`, voice_description: m.description, generated_voice_id: gen });
      if (r.voice_id) state.voices[m.key] = { voiceId: r.voice_id, kind: "remix", gender: m.gender };
      console.log(`+ remix ${m.key}`, r.voice_id ?? "");
    } catch (e) { console.warn(`- remix ${m.key} failed (remix may not support this voice):`, (e as Error).message.slice(0, 200)); }
  }
}

// ---------- Knowledge base ----------
async function setupKb(state: State) {
  if (state.knowledgeBase) return;
  const text = await fs.readFile(path.join("knowledge", "practice.md"), "utf-8");
  const r = await el("POST", "/v1/convai/knowledge-base/text", { text, name: "Durham Smile Studio practice facts (fictional)" });
  if (r.id) state.knowledgeBase = { id: r.id, name: r.name ?? "practice facts" };
  console.log("+ knowledge base", r.id ?? "");
}

// ---------- Agents ----------
function dataCollection(fields: Record<string, { type: string; description: string; enum?: readonly string[] }>) {
  const out: Record<string, unknown> = {};
  for (const [id, f] of Object.entries(fields)) out[id] = { type: f.type, description: f.description, ...(f.enum ? { enum: [...f.enum] } : {}) };
  return out;
}

function callerDataCollection() {
  const fields: Record<string, { type: string; description: string; enum?: readonly string[] }> = {};
  for (const r of RUBRIC) fields[r.id] = { type: "integer", description: r.description };
  Object.assign(fields, EXTRA_FIELDS);
  return dataCollection(fields);
}

const OVERRIDES = {
  conversation_config_override: {
    agent: { first_message: true, language: false, prompt: { prompt: false, llm: false } },
    tts: { voice_id: true, model_id: true, stability: true, similarity_boost: true, speed: true },
    conversation: { max_duration_seconds: true },
  },
};

function kbLocator(state: State) {
  return state.knowledgeBase ? [{ type: "text", name: state.knowledgeBase.name, id: state.knowledgeBase.id }] : [];
}

async function callerPayload(state: State, env: EnvironmentId) {
  const prompt = await fs.readFile(path.join("elevenlabs", "prompts", "caller.md"), "utf-8");
  const e = ENVIRONMENTS[env];
  const voice = Object.values(state.voices)[0]?.voiceId ?? FALLBACK_VOICE;
  return {
    name: `Money on the Line - mystery patient (${e.label})`,
    tags: ["money-on-the-line", "caller", env],
    conversation_config: {
      agent: {
        first_message: "Oh hi, yeah, um, I was just wondering about Invisalign?",
        language: "en",
        disable_first_message_interruptions: false,
        dynamic_variables: {
          dynamic_variable_placeholders: {
            practice_name: "Durham Smile Studio", persona_name: "Gemma", persona_age: 34, persona_area: "Chester-le-Street",
            persona_situation: "mum of two", speaking_style: "friendly, a bit rushed", treatment: "Invisalign",
            objection: "it sounds expensive", environment_context: e.context, focus: "asking for the booking",
          },
        },
        prompt: { prompt, llm: state.llm?.caller, service_tier: "fast", temperature: 0.8, knowledge_base: kbLocator(state) },
      },
      tts: { voice_id: voice, model_id: TTS_MODEL, expressive_mode: true, stability: 0.5, similarity_boost: 0.7 },
      asr: { quality: "high", provider: "scribe_realtime", keywords: ["Invisalign", "implant", "whitening", "consultation", "finance"] },
      turn: {
        turn_eagerness: "normal",
        turn_timeout: 8,
        silence_end_call_timeout: 20,
        speculative_turn: true,
        soft_timeout_config: {
          timeout_seconds: 3.5,
          message: "Erm...",
          additional_soft_timeout_messages: ["Sorry, one sec...", "Hmm, yeah...", "Right..."],
          randomize_fillers: true,
          max_soft_timeouts_per_generation: 1,
          disable_until_first_user_message: true,
        },
      },
      conversation: {
        max_duration_seconds: 150,
        client_events: ["audio", "interruption", "user_transcript", "agent_response", "agent_response_correction"],
        ...(e.preset ? { background_sound: { source_type: "preset", source_id: e.preset, volume: e.volume, crossfade_loop: true } } : {}),
      },
    },
    platform_settings: {
      summary_language: "en",
      analysis_llm: state.llm?.analysis,
      data_collection: callerDataCollection(),
      evaluation: { criteria: EVALUATION_CRITERIA.map((c) => ({ ...c, type: "prompt" })) },
      overrides: OVERRIDES,
      call_limits: { agent_concurrency_limit: 2, daily_limit: 50 },
    },
  };
}

async function drillPayload(state: State) {
  const prompt = await fs.readFile(path.join("elevenlabs", "prompts", "drill.md"), "utf-8");
  const voice = Object.values(state.voices)[0]?.voiceId ?? FALLBACK_VOICE;
  return {
    name: "Money on the Line - drill coach",
    tags: ["money-on-the-line", "drill"],
    conversation_config: {
      agent: {
        first_message: "Hiya, um, I was ringing about {{treatment}}? Is now okay?",
        language: "en",
        dynamic_variables: {
          dynamic_variable_placeholders: {
            receptionist_name: "Sarah", practice_name: "Durham Smile Studio", focus: "value before price",
            weak_skills: "Value before price, Asked for the booking", last_score: "54", persona_name: "Gemma",
            treatment: "Invisalign", objection: "it sounds expensive",
          },
        },
        prompt: { prompt, llm: state.llm?.caller, temperature: 0.6, knowledge_base: kbLocator(state) },
      },
      tts: { voice_id: voice, model_id: TTS_MODEL, expressive_mode: true, stability: 0.45, similarity_boost: 0.8 },
      turn: { turn_eagerness: "patient", turn_timeout: 10, silence_end_call_timeout: 30 },
      conversation: { max_duration_seconds: 300, client_events: ["audio", "interruption", "user_transcript", "agent_response", "agent_response_correction"] },
    },
    platform_settings: {
      summary_language: "en",
      analysis_llm: state.llm?.analysis,
      data_collection: dataCollection(DRILL_FIELDS),
      overrides: OVERRIDES,
      auth: { enable_auth: true }, // browser sessions only via server-issued signed URLs
    },
  };
}

async function upsertAgent(state: State, key: string, payload: unknown) {
  if (state.agents[key]) {
    await el("PATCH", `/v1/convai/agents/${state.agents[key]}`, payload);
    console.log(`~ updated agent ${key}`);
  } else {
    const r = await el("POST", "/v1/convai/agents/create", payload);
    if (r.agent_id) state.agents[key] = r.agent_id;
    console.log(`+ created agent ${key}`, r.agent_id ?? "");
  }
}

async function setupAgents(state: State) {
  if (!state.llm) await pickLlms(state);
  // Not every OpenAI model is allowed for post-call analysis: walk the preference list until one is accepted.
  const prefs = ANALYSIS_LLM_PREFS.slice(ANALYSIS_LLM_PREFS.indexOf(state.llm!.analysis) + 1);
  for (;;) {
    try { await upsertAgent(state, "caller_home", await callerPayload(state, "home")); break; }
    catch (e) {
      const msg = (e as Error).message;
      if (!/not supported for analysis/.test(msg) || prefs.length === 0) throw e;
      state.llm!.analysis = prefs.shift()!;
      console.log("analysis LLM not accepted, trying", state.llm!.analysis);
    }
  }
  for (const env of Object.keys(ENVIRONMENTS) as EnvironmentId[]) await upsertAgent(state, `caller_${env}`, await callerPayload(state, env));
  await upsertAgent(state, "drill", await drillPayload(state));
}

// ---------- Phone (Twilio trial) ----------
async function setupPhone(state: State) {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_PHONE_NUMBER: num } = process.env;
  if (state.phoneNumberId) return;
  if (!sid || !token || !num) { console.log("- skip phone: set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER in .env.local"); return; }
  const r = await el("POST", "/v1/convai/phone-numbers", { phone_number: num, label: "Money on the Line demo (Twilio trial)", sid, token, provider: "twilio", supports_outbound: true, supports_inbound: false });
  if (r.phone_number_id) state.phoneNumberId = r.phone_number_id;
  console.log("+ phone number imported", r.phone_number_id ?? "");
}

// ---------- .env.local sync (IDs only, never secrets) ----------
async function syncEnv(state: State) {
  const file = ".env.local";
  let txt = existsSync(file) ? await fs.readFile(file, "utf-8") : "";
  const set = (k: string, v?: string) => {
    if (!v) return;
    const line = `${k}=${v}`;
    txt = new RegExp(`^${k}=.*$`, "m").test(txt) ? txt.replace(new RegExp(`^${k}=.*$`, "m"), line) : `${txt.trimEnd()}\n${line}\n`;
  };
  for (const [k, id] of Object.entries(state.agents)) set(`EL_AGENT_${k.toUpperCase()}`, id);
  set("EL_PHONE_NUMBER_ID", state.phoneNumberId);
  if (!DRY) await fs.writeFile(file, txt, "utf-8");
}

async function main() {
  if (!KEY) throw new Error("ELEVENLABS_API_KEY missing from .env.local");
  const state = await loadState();
  const me = await el("GET", "/v1/user/subscription").catch(() => null);
  if (me) console.log(`Account tier: ${me.tier}, characters used ${me.character_count}/${me.character_limit}`);
  const run = (x: string) => ONLY === "all" || ONLY === x;
  if (run("llms") || run("agents")) await pickLlms(state);
  if (run("voices")) await setupVoices(state);
  if (run("kb")) await setupKb(state);
  if (run("agents")) await setupAgents(state);
  if (run("phone")) await setupPhone(state);
  if (!DRY) await saveState(state);
  await syncEnv(state);
  console.log("Done. State:", JSON.stringify({ ...state, voices: Object.keys(state.voices) }, null, 2));
}

main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
