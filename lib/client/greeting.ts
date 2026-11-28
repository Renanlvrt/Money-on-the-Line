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
    const log = (msg: string) =>
      fetch("/api/test/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ msg: `greeting ${msg}` }) }).catch(() => {});
    let floor = 0; // learnt from the first second (ringing / room), then tracks the quietest level
    const calib: number[] = [];
    let speechMs = 0;
    let quietMs = 0;
    let firstSpeech = 0;
    let lastLog = 0;
    const started = Date.now();
    const STEP = 50;
    const timer = setInterval(() => {
      an.getFloatFrequencyData(bins);
      const speech = band(700, 3000);
      const tone = band(380, 470);
      const now = Date.now();
      if (now - started < 1000) { calib.push(speech); onLevel(0); return; }
      if (!floor) { calib.sort((a, b) => a - b); floor = calib[Math.floor(calib.length / 2)] ?? -70; log(`floor ${floor.toFixed(1)} dB`); }
      if (speech < floor) floor = speech; else floor += 0.01; // follow the room slowly upwards, instantly downwards
      // Speech: clearly above the room in the 700-3000 Hz band. The ringback tone (400/450 Hz) does not reach this band
      // (measured: speech band stays at the floor while the tone band jumps), so no tone comparison is needed.
      const voiced = speech > floor + 6;
      if (voiced && speechMs === 0) log(`voice start ${speech.toFixed(1)} (floor ${floor.toFixed(1)})`);
      onLevel(Math.max(0, Math.min(1, (speech - floor) / 30)));
      if (voiced) {
        if (!firstSpeech) firstSpeech = now;
        speechMs += STEP;
        quietMs = 0;
      } else if (speechMs > 0) {
        quietMs += STEP;
        if (speechMs < 250 && quietMs > 600) { speechMs = 0; firstSpeech = 0; } // a click or bump, not a hello
      }
      if (now - lastLog > 1000) { lastLog = now; log(`speech ${speech.toFixed(1)} tone ${tone.toFixed(1)} floor ${floor.toFixed(1)} speechMs ${speechMs} quietMs ${quietMs}`); }
      // Greeting finished: >=300 ms of speech then >=600 ms of quiet, or 4 s after they started talking.
      if (speechMs >= 200 && (quietMs >= 600 || now - firstSpeech > 4000)) { log("detected -> AI starts"); done?.("greeting"); }
      else if (now - started > timeoutMs) done?.("timeout");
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
