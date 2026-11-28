// Server-only ElevenLabs helpers. The API key never leaves the server.
import { readFileSync } from "node:fs";
import path from "node:path";
import type { EnvironmentId } from "../personas";

const API = "https://api.elevenlabs.io";

export function elKey(): string {
  const k = process.env.ELEVENLABS_API_KEY;
  if (!k) throw new Error("ELEVENLABS_API_KEY missing in .env.local");
  return k;
}

export async function el<T = unknown>(p: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(API + p, { ...init, headers: { "xi-api-key": elKey(), ...(init.headers ?? {}) }, cache: "no-store" });
  if (!res.ok) throw new Error(`ElevenLabs ${p} -> HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as T;
}

export type AgentKey = `caller_${EnvironmentId}` | "drill";

export function agentId(key: AgentKey): string {
  const id = process.env[`EL_AGENT_${key.toUpperCase()}`];
  if (!id) throw new Error(`EL_AGENT_${key.toUpperCase()} missing: run npm run el:setup`);
  return id;
}

export interface VoiceInfo { key: string; voiceId: string; kind: string; gender: string }

/** Voice roster created by scripts/setup-elevenlabs.ts (local, gitignored). */
export function voices(): VoiceInfo[] {
  try {
    const st = JSON.parse(readFileSync(path.join(process.cwd(), "elevenlabs", "state.json"), "utf-8"));
    return Object.entries(st.voices ?? {}).map(([key, v]) => ({ key, ...(v as Omit<VoiceInfo, "key">) }));
  } catch {
    return [];
  }
}

export function pickVoice(gender: string, preferKey?: string): VoiceInfo | undefined {
  const all = voices();
  if (preferKey) {
    const v = all.find((x) => x.key === preferKey);
    if (v) return v;
  }
  const matching = all.filter((v) => v.gender === gender);
  const pool = matching.length ? matching : all;
  return pool[Math.floor(Math.random() * pool.length)];
}

export async function signedUrl(agent: string): Promise<string> {
  const r = await el<{ signed_url: string }>(`/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agent)}`);
  const u = new URL(r.signed_url);
  if (u.protocol !== "wss:" || !u.hostname.endsWith(".elevenlabs.io")) throw new Error("Unexpected signed URL");
  return r.signed_url;
}

export function isLocalRequest(req: Request): boolean {
  const host = new URL(req.url).hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}
