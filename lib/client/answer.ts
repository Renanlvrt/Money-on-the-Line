"use client";
// Listens to the call audio (virtual cable) and resolves when a human voice starts: the receptionist answered.
// Ignores the UK ringback tone (400/450 Hz bursts) by requiring energy in the speech band above 700 Hz.

export interface AnswerWatch {
  promise: Promise<"voice" | "timeout" | "cancelled">;
  stop: () => void;
}

export function watchForAnswer(deviceId: string | undefined, onLevel: (lvl: number) => void, timeoutMs = 60000): AnswerWatch {
  let stopped = false;
  let cleanup = () => {};
  let settle: (result: "voice" | "timeout" | "cancelled") => void = () => {};
  const promise = new Promise<"voice" | "timeout" | "cancelled">((resolve, reject) => {
    settle = (result) => {
      if (stopped) return;
      stopped = true;
      cleanup();
      resolve(result);
    };
    void (async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
    const ctx = new AudioContext();
    const src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser();
    an.fftSize = 2048;
    src.connect(an);
    const bins = new Float32Array(an.frequencyBinCount);
    const hz = ctx.sampleRate / an.fftSize;
    const band = (lo: number, hi: number) => {
      let s = 0, n = 0;
      for (let i = Math.floor(lo / hz); i <= Math.ceil(hi / hz); i++) { s += Math.pow(10, bins[i] / 10); n++; }
      return 10 * Math.log10(s / n + 1e-12);
    };
    let floor = -90;
    let voiced = 0;
    const started = Date.now();
    const timer = setInterval(() => {
      if (stopped) return;
      an.getFloatFrequencyData(bins);
      const speech = band(700, 3000);
      const tone = band(380, 470);
      if (speech < floor + 6) floor = 0.95 * floor + 0.05 * speech; // track background
      const isVoice = speech > Math.max(floor + 14, -75) && speech > tone - 12;
      onLevel(Math.max(0, Math.min(1, (speech + 90) / 60)));
      voiced = isVoice ? voiced + 1 : Math.max(0, voiced - 1);
      if (voiced >= 4) settle("voice"); // ~200 ms of speech
      else if (Date.now() - started > timeoutMs) settle("timeout");
    }, 50);
    cleanup = () => {
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
      ctx.close().catch(() => {});
    };
    })().catch((error) => { if (!stopped) reject(error); });
  });
  return {
    promise,
    stop: () => settle("cancelled"),
  };
}

export async function phoneLinkResult(action: "dial" | "dialphone" | "transfer" | "hangup", phone?: string): Promise<{ ok: boolean; output?: string; error?: string }> {
  try {
    const r = await fetch("/api/phonelink", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, phone }) });
    return await r.json();
  } catch {
    return { ok: false, error: "Phone Link automation request failed" };
  }
}

export async function phoneLink(action: "dial" | "transfer" | "hangup", phone?: string): Promise<boolean> {
  return (await phoneLinkResult(action, phone)).ok;
}
