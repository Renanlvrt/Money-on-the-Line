// Voice lab (local only): re-clone the founder's voice from a fresh casual recording, preview, and switch the demo voice.
import { promises as fs } from "node:fs";
import path from "node:path";
import { elKey } from "./el";

const STATE = path.join(process.cwd(), "elevenlabs", "state.json");

type VoiceRec = { voiceId: string; kind: string; gender: string };
type State = { voices: Record<string, VoiceRec>; [k: string]: unknown };

export async function readState(): Promise<State> {
  return JSON.parse(await fs.readFile(STATE, "utf-8"));
}
async function writeState(s: State) {
  const tmp = STATE + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(s, null, 2) + "\n", "utf-8");
  await fs.rename(tmp, STATE);
}

export const PREVIEW_TEXT =
  "Hi, yeah, I'm just calling about Invisalign. How much is it, more or less? And do you do a payment plan, or is it all in one go?";

/** Listening variants. v3 keeps a clone's own accent best and understands accent tags; v4 turbo is the live-call model. */
export const VARIANTS = {
  v3_plain: { label: "v3 (accent-faithful)", model: "eleven_v3", prefix: "", settings: { stability: 0.5, similarity_boost: 0.9 } },
  v3_french: { label: "v3 + slight French accent", model: "eleven_v3", prefix: "[slight French accent] ", settings: { stability: 0.5, similarity_boost: 0.9 } },
  turbo_french: { label: "Live model + French tag", model: "eleven_v4_turbo", prefix: "[slight French accent] ", settings: { stability: 0.5, similarity_boost: 0.95, style: 0 } },
  multi_v2: { label: "Multilingual v2", model: "eleven_multilingual_v2", prefix: "", settings: { stability: 0.55, similarity_boost: 0.95, style: 0 } },
} as const;
export type VariantId = keyof typeof VARIANTS;

/** Saves the recording (gitignored folder) and creates a new Instant Voice Clone with background-noise removal. */
export async function createClone(audio: Blob, key: string): Promise<string> {
  const dir = path.join(process.cwd(), "recordings");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, `${key}.webm`), Buffer.from(await audio.arrayBuffer()));
  const fd = new FormData();
  fd.append("name", `MOTL ${key}`);
  fd.append("description", "Founder (consented). Casual phone-style recording, re-clone for naturalness.");
  fd.append("remove_background_noise", "false"); // ElevenLabs: noise removal can degrade clean samples
  fd.append("files", audio, `${key}.webm`);
  const res = await fetch("https://api.elevenlabs.io/v1/voices/add", { method: "POST", headers: { "xi-api-key": elKey() }, body: fd });
  if (!res.ok) throw new Error(`clone HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const { voice_id } = (await res.json()) as { voice_id: string };
  const s = await readState();
  s.voices[key] = { voiceId: voice_id, kind: "clone", gender: "male" };
  await writeState(s);
  return voice_id;
}

/** Makes `key` the demo voice: clone_founder points at it; the previous one is kept as clone_founder_previous. */
export async function setDemoVoice(key: string) {
  const s = await readState();
  if (!s.voices[key]) throw new Error(`unknown voice ${key}`);
  if (key === "clone_founder") return;
  if (!s.voices.clone_founder_original) s.voices.clone_founder_original = s.voices.clone_founder;
  s.voices.clone_founder = { ...s.voices[key] };
  await writeState(s);
}

export async function preview(voiceId: string, variant: VariantId = "v3_plain", text = PREVIEW_TEXT) {
  const v = VARIANTS[variant] ?? VARIANTS.v3_plain;
  for (const model of [v.model, "eleven_multilingual_v2"]) {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": elKey(), "Content-Type": "application/json" },
      body: JSON.stringify({ text: v.prefix + text, model_id: model, voice_settings: v.settings }),
    });
    if (res.ok) return res;
  }
  throw new Error("preview failed");
}
