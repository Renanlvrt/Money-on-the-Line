"use client";
// Audio routing for the "call from my phone" demo (Phone Link over Bluetooth).
//  cables : Phone Link (Windows defaults switched by /api/audio-mode) <-> virtual cables <-> AI
//           AI hears  = "CABLE Output"          (Phone Link plays the call into CABLE Input)
//           AI speaks = "Hi-Fi Cable Input"     (Phone Link microphone = Hi-Fi Cable Output)
//  hfp    : AI talks straight to the iPhone hands-free endpoints (no cables)
//  laptop : normal mic + speakers (browser fallback)

export type Route = "speaker" | "cables" | "hfp" | "laptop";

export const ROUTES: Record<Route, { label: string; hint: string; inMatch?: RegExp; outMatch?: RegExp; switchDefaults: boolean }> = {
  speaker: {
    label: "Speakerphone next to the laptop (fast, recommended)",
    hint: "Click Call: your iPhone rings the receptionist. The call sound must stay on the iPhone (not the laptop): tap Speaker on the iPhone and keep it next to the laptop. Alex replies after their hello.",
    switchDefaults: false,
  },
  cables: {
    label: "My phone line (Phone Link + virtual cables, slower)",
    hint: "Click Call once. Your mobile rings the receptionist; Alex hears and talks straight down the line (no echo). Alex waits for their hello.",
    inMatch: /^CABLE Output/i,
    outMatch: /Hi-Fi Cable Input/i,
    switchDefaults: true,
  },
  hfp: {
    label: "My phone line (direct iPhone hands-free)",
    hint: "Experimental: AI plugs straight into the Bluetooth call audio.",
    inMatch: /Hands-Free/i,
    outMatch: /Hands-Free/i,
    switchDefaults: false,
  },
  laptop: { label: "Laptop mic & speakers (browser fallback)", hint: "No phone. Talk to the caller on this laptop.", switchDefaults: false },
};

export async function resolveDevices(route: Route): Promise<{ inputDeviceId?: string; outputDeviceId?: string; missing: string[] }> {
  const r = ROUTES[route];
  if (!r.inMatch && !r.outMatch) return { missing: [] };
  // Labels are only visible after microphone permission.
  const s = await navigator.mediaDevices.getUserMedia({ audio: true });
  s.getTracks().forEach((t) => t.stop());
  const devices = await navigator.mediaDevices.enumerateDevices();
  const input = devices.find((d) => d.kind === "audioinput" && r.inMatch!.test(d.label));
  const output = devices.find((d) => d.kind === "audiooutput" && r.outMatch!.test(d.label));
  const missing = [];
  if (!input) missing.push(`input matching ${r.inMatch}`);
  if (!output) missing.push(`output matching ${r.outMatch}`);
  return { inputDeviceId: input?.deviceId, outputDeviceId: output?.deviceId, missing };
}

export async function setAudioMode(mode: "call" | "normal" | "speaker"): Promise<void> {
  const res = await fetch("/api/audio-mode", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode }) });
  const result = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok || !result.ok) throw new Error(result.error || `Could not switch Windows audio to ${mode} mode`);
}
