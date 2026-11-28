"use client";
import { useEffect, useRef, useState } from "react";
import { phoneLink } from "@/lib/client/answer";

const log = (msg: string) =>
  fetch("/api/test/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ msg }) }).catch(() => {});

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
  const [phone, setPhone] = useState("");
  const [callState, setCallState] = useState("");
  const labelsRef = useRef<Record<string, string>>({});
  const stopRef = useRef<() => void>(() => {});

  async function load() {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach((t) => t.stop());
    const all = await navigator.mediaDevices.enumerateDevices();
    const skip = (id: string) => id === "default" || id === "communications";
    const ins = all.filter((d) => d.kind === "audioinput" && !skip(d.deviceId));
    const outs = all.filter((d) => d.kind === "audiooutput" && !skip(d.deviceId));
    for (const d of [...ins, ...outs]) labelsRef.current[d.deviceId] = d.label;
    log(`devices loaded: in=[${ins.map((d) => d.label).join(" | ")}] out=[${outs.map((d) => d.label).join(" | ")}]`);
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
    let tick = 0;
    const timer = setInterval(() => {
      const lv: Record<string, number> = {};
      for (const m of meters) {
        m.an.getFloatTimeDomainData(m.buf);
        let p = 0;
        for (const x of m.buf) p = Math.max(p, Math.abs(x));
        lv[m.id] = p;
      }
      setLevels(lv);
      tick++;
      if (tick % 12 === 0) {
        const loud = Object.entries(lv).filter(([, v]) => v > 0.02).map(([k, v]) => `${labelsRef.current[k] ?? k}=${v.toFixed(2)}`);
        log(`levels: ${loud.length ? loud.join(", ") : "all silent"}`);
      }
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
    log(`transcript from ${labelsRef.current[recDev]}: "${j.text ?? ""}" ${j.error ?? ""}`);
  }

  async function play() {
    setPlayState("playing…");
    log(`playing test voice into ${labelsRef.current[outDev]}`);
    const a = new Audio("/api/test/tts") as HTMLAudioElement & { setSinkId(id: string): Promise<void> };
    await a.setSinkId(outDev);
    a.onended = () => setPlayState("finished: did your friend hear it?");
    a.onerror = () => setPlayState("error loading test voice");
    await a.play();
  }

  async function setAudio(m: "call" | "normal"): Promise<boolean> {
    setMode("switching…");
    try {
      const r = await fetch("/api/audio-mode", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: m }) });
      const j = await r.json();
      setMode(j.ok ? `${m} mode\n${j.output}` : `error: ${j.error}`);
      return Boolean(j.ok);
    } catch (e) {
      setMode(`error: ${(e as Error).message}`);
      return false;
    }
  }

  useEffect(() => {
    fetch("/api/voices").then((r) => r.json()).then((v) => v.demoNumber && setPhone(v.demoNumber)).catch(() => {});
    return () => stopRef.current();
  }, []);

  async function call() {
    if (!inputs.length) await load();
    setCallState("switching audio to the cables…");
    if (!(await setAudio("call"))) { setCallState("Could not select the virtual cables. Check the audio error above."); return; }
    setCallState("dialling from your iPhone…");
    log(`CALL ${phone.slice(0, 5)}…`);
    window.location.href = `tel:${phone.replace(/\s/g, "")}`;
    setCallState("Press Call and Transfer to PC in Phone Link, then run Test 1 and Test 2.");
  }

  async function hangup() {
    stopRef.current();
    const ended = await phoneLink("hangup");
    await setAudio("normal");
    log("HANGUP");
    setCallState(ended ? "hung up, laptop audio back to normal" : "Laptop audio is normal. End the phone call in Phone Link if it is still active.");
  }

  return (
    <div className="space-y-6">
      <div className="card">
        <h1 className="text-2xl font-semibold">Phone audio test</h1>
        <p className="mt-1 text-muted">Step 1: call your friend from here. Step 2: Test 1. Step 3: Test 2. No AI caller involved.</p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-[220px]">
            <label className="label">Friend&apos;s number</label>
            <input className="input font-mono" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <button className="btn-money" onClick={call} disabled={!phone}>📞 Call</button>
          <button className="btn-bad" onClick={hangup}>Hang up</button>
        </div>
        {callState && <p className="mt-2 text-sm text-money">{callState}</p>}
        <div className="mt-4 flex flex-wrap gap-3 border-t border-line pt-4">
          <button className="btn-ghost" onClick={load}>Load devices</button>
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
