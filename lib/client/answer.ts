"use client";
// Listens to the call audio (virtual cable) and resolves when a human voice starts: the receptionist answered.
// Ignores the UK ringback tone (400/450 Hz bursts) by requiring energy in the speech band above 700 Hz.

export interface AnswerWatch {
  promise: Promise<"voice" | "timeout">;
  stop: () => void;
}

export function watchForAnswer(deviceId: string | undefined, onLevel: (lvl: number) => void, timeoutMs = 60000): AnswerWatch {
  let stopped = false;
  let cleanup = () => {};
  const promise = new Promise<"voice" | "timeout">(async (resolve) => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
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
      if (voiced >= 4) finish("voice"); // ~200 ms of speech
      else if (Date.now() - started > timeoutMs) finish("timeout");
    }, 50);
    cleanup = () => {
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
      ctx.close().catch(() => {});
    };
    function finish(r: "voice" | "timeout") {
      if (stopped) return;
      stopped = true;
      cleanup();
      resolve(r);
    }
  });
  return {
    promise,
    stop: () => {
      stopped = true;
      cleanup();
    },
  };
}

export async function phoneLink(action: "dial" | "transfer" | "hangup"): Promise<boolean> {
  try {
    const r = await fetch("/api/phonelink", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    return Boolean((await r.json()).ok);
  } catch {
    return false;
  }
}
