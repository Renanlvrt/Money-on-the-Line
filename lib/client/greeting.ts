"use client";
// Speakerphone demo: the founder's iPhone is on speaker next to the laptop. Listens on the laptop mic for the
// receptionist's greeting ("Durham Smile Studio, Sarah speaking…") and resolves once they stop talking, so the
// AI caller replies after a natural pause. Ignores the UK ringback tone (400/450 Hz) by requiring speech-band energy.

export interface GreetingWatch {
  promise: Promise<"greeting" | "manual" | "timeout" | "cancelled">;
  /** Start now without waiting (the "Start talking now" button). */
  skip: () => void;
  stop: () => void;
}

export function waitForGreeting(onLevel: (lvl: number) => void, timeoutMs = 90000): GreetingWatch {
  let done: ((r: "greeting" | "manual" | "timeout" | "cancelled") => void) | null = null;
  let cleanup = () => {};
  const promise = new Promise<"greeting" | "manual" | "timeout" | "cancelled">((resolve) => {
    done = (r) => {
      if (!done) return;
      done = null;
      cleanup();
      resolve(r);
    };
  });

  (async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true } });
    const ctx = new AudioContext();
    const an = ctx.createAnalyser();
    an.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(an);
    const bins = new Float32Array(new ArrayBuffer(an.frequencyBinCount * 4));
    const hz = ctx.sampleRate / an.fftSize;
    const band = (lo: number, hi: number) => {
      let s = 0, n = 0;
      for (let i = Math.floor(lo / hz); i <= Math.ceil(hi / hz); i++) { s += Math.pow(10, bins[i] / 10); n++; }
      return 10 * Math.log10(s / n + 1e-12);
    };
    let floor = -80;
    let speechMs = 0;
    let quietMs = 0;
    let firstSpeech = 0;
    const started = Date.now();
    const STEP = 50;
    const timer = setInterval(() => {
      an.getFloatFrequencyData(bins);
      const speech = band(700, 3000);
      const tone = band(380, 470);
      if (speech < floor + 6) floor = 0.97 * floor + 0.03 * speech; // track the room
      const voiced = speech > Math.max(floor + 12, -70) && speech > tone - 10;
      onLevel(Math.max(0, Math.min(1, (speech - floor) / 40)));
      if (voiced) {
        if (!firstSpeech) firstSpeech = Date.now();
        speechMs += STEP;
        quietMs = 0;
      } else if (speechMs > 0) {
        quietMs += STEP;
      }
      // Greeting finished: ≥400 ms of speech, then ≥700 ms of quiet (or 5 s after they started, whichever first).
      if (speechMs >= 400 && (quietMs >= 700 || Date.now() - firstSpeech > 5000)) done?.("greeting");
      else if (Date.now() - started > timeoutMs) done?.("timeout");
    }, STEP);
    cleanup = () => {
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
      ctx.close().catch(() => {});
    };
    if (!done) cleanup(); // cancelled while starting
  })().catch(() => done?.("manual"));

  return { promise, skip: () => done?.("manual"), stop: () => done?.("cancelled") };
}
