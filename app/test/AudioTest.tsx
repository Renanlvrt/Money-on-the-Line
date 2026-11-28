"use client";
import { useEffect, useRef, useState } from "react";

type Dev = { deviceId: string; label: string };

export default function AudioTest() {
  const [inputs, setInputs] = useState<Dev[]>([]);
  const [outputs, setOutputs] = useState<Dev[]>([]);
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [peaks, setPeaks] = useState<Record<string, number>>({});
  const [listening, setListening] = useState(false);
  const [recDev, setRecDev] = useState("");
  const [recState, setRecState] = useState("");
  const [transcript, setTranscript] = useState("");
  const [outDev, setOutDev] = useState("");
  const [playState, setPlayState] = useState("");
  const [mode, setMode] = useState("");
  const stopRef = useRef<() => void>(() => {});

  async function load() {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    const all = await navigator.mediaDevices.enumerateDevices();
    const skip = (id: string) => id === "default" || id === "communications";
    const ins = all.filter((d) => d.kind === "audioinput" && !skip(d.deviceId));
    const outs = all.filter((d) => d.kind === "audiooutput" && !skip(d.deviceId));
    setInputs(ins.map((d) => ({ deviceId: d.deviceId, label: d.label })));
    setOutputs(outs.map((d) => ({ deviceId: d.deviceId, label: d.label })));
    setRecDev((v) => v || ins.find((d) => /^CABLE Output/i.test(d.label))?.deviceId || ins[0]?.deviceId || "");
    setOutDev((v) => v || outs.find((d) => /Hi-Fi Cable Input/i.test(d.label))?.deviceId || outs[0]?.deviceId || "");
  }

  async function listenAll() {
    stopRef.current();
    setPeaks({});
    const ctx = new AudioContext();
    const streams: MediaStream[] = [];
    const meters: { id: string; an: AnalyserNode; buf: Float32Array<ArrayBuffer> }[] = [];
    for (const d of inputs) {
      try {
        const st = await navigator.mediaDevices.getUserMedia({
          audio: { deviceId: { exact: d.deviceId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        });
        streams.push(st);
        const an = ctx.createAnalyser();
        an.fftSize = 1024;
        ctx.createMediaStreamSource(st).connect(an);
        meters.push({ id: d.deviceId, an, buf: new Float32Array(new ArrayBuffer(an.fftSize * 4)) });
      } catch {
        /* device busy or unavailable */
      }
    }
    const timer = setInterval(() => {
      const lv: Record<string, number> = {};
      for (const m of meters) {
        m.an.getFloatTimeDomainData(m.buf);
        let p = 0;
        for (const x of m.buf) p = Math.max(p, Math.abs(x));
        lv[m.id] = p;
      }
      setLevels(lv);
      setPeaks((old) => {
        const n = { ...old };
        for (const k in lv) n[k] = Math.max(n[k] ?? 0, lv[k]);
        return n;
      });
    }, 80);
    setListening(true);
    stopRef.current = () => {
      clearInterval(timer);
      streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
      ctx.close().catch(() => {});
      setListening(false);
    };
  }

  async function record5() {
    setTranscript("");
    setRecState("recording 5 s… talk now");
    const st = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: { exact: recDev }, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    const rec = new MediaRecorder(st);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.start();
    await new Promise((r) => setTimeout(r, 5000));
    await new Promise<void>((r) => {
      rec.onstop = () => r();
      rec.stop();
    });
    st.getTracks().forEach((t) => t.stop());
    setRecState("transcribing…");
    const res = await fetch("/api/test/stt", { method: "POST", body: new Blob(chunks, { type: "audio/webm" }) });
    const j = await res.json();
    setRecState(j.error ? `error: ${j.error}` : `done (${j.model})`);
    setTranscript(j.text || "(nothing heard)");
  }

  async function play() {
    setPlayState("playing…");
    const a = new Audio("/api/test/tts") as HTMLAudioElement & { setSinkId(id: string): Promise<void> };
    await a.setSinkId(outDev);
    a.onended = () => setPlayState("finished: did your friend hear it?");
    a.onerror = () => setPlayState("error loading test voice");
    await a.play();
  }

  async function setAudio(m: "call" | "normal") {
    setMode("switching…");
    const r = await fetch("/api/audio-mode", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: m }) });
    const j = await r.json();
    setMode(j.ok ? `${m} mode\n${j.output}` : `error: ${j.error}`);
  }

  useEffect(() => () => stopRef.current(), []);

  return (
    <div className="space-y-6">
      <div className="card">
        <h1 className="text-2xl font-semibold">Phone audio test</h1>
        <p className="mt-1 text-muted">Start a normal call in Phone Link (Call on PC), then run the two tests. No AI caller involved.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button className="btn-money" onClick={load}>Load devices</button>
          <button className="btn-ghost" onClick={() => setAudio("call")}>Windows audio → call mode (cables)</button>
          <button className="btn-ghost" onClick={() => setAudio("normal")}>Windows audio → normal</button>
        </div>
        {mode && <p className="mt-2 whitespace-pre-line font-mono text-xs text-muted">{mode}</p>}
      </div>

      <div className="card space-y-4">
        <h2 className="text-xl font-semibold">Test 1 · Can we hear the receptionist?</h2>
        <p className="text-sm text-muted">Click Listen, then ask your friend to talk. The bar that moves is the device carrying their voice.</p>
        <button className="btn-money" onClick={listening ? () => stopRef.current() : listenAll} disabled={!inputs.length}>
          {listening ? "Stop listening" : "Listen to all inputs"}
        </button>
        <div className="space-y-2">
          {inputs.map((d) => (
            <div key={d.deviceId}>
              <div className="flex justify-between gap-3 text-sm">
                <span>{d.label}</span>
                <span className="font-mono text-xs text-muted">now {(levels[d.deviceId] ?? 0).toFixed(2)} · max {(peaks[d.deviceId] ?? 0).toFixed(2)}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-white/5">
                <div className="h-2 rounded-full bg-money" style={{ width: `${Math.min(100, (levels[d.deviceId] ?? 0) * 200)}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3 border-t border-line pt-4">
          <div className="min-w-[280px] flex-1">
            <label className="label">Record from</label>
            <select className="input" value={recDev} onChange={(e) => setRecDev(e.target.value)}>
              {inputs.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}
            </select>
          </div>
          <button className="btn-money" onClick={record5} disabled={!recDev}>Record 5 s → transcript</button>
        </div>
        {recState && <p className="text-xs text-muted">{recState}</p>}
        {transcript && <p className="rounded-xl bg-white/5 p-3 text-lg">“{transcript}”</p>}
      </div>

      <div className="card space-y-4">
        <h2 className="text-xl font-semibold">Test 2 · Can the receptionist hear the AI?</h2>
        <p className="text-sm text-muted">Plays one line in the demo caller&apos;s voice into the selected device. Your friend says if they heard it.</p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[280px] flex-1">
            <label className="label">Play into</label>
            <select className="input" value={outDev} onChange={(e) => setOutDev(e.target.value)}>
              {outputs.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}
            </select>
          </div>
          <button className="btn-money" onClick={play} disabled={!outDev}>Play test voice</button>
        </div>
        {playState && <p className="text-xs text-muted">{playState}</p>}
      </div>
    </div>
  );
}
