"use client";
import { useEffect, useRef, useState } from "react";

const PROMPTS = [
  "Ring a mate: tell them about your week, what annoyed you, what was good. Laugh if something is funny.",
  "Pretend you're calling a gym: ask how much it is, if there's a student deal, hesitate, ask again.",
  "Describe your favourite food place in Durham to someone who's never been. Ramble a bit.",
  "Pretend you're calling a dentist: 'um, hi, yeah, I was wondering…' ask about prices, say it sounds expensive.",
  "Tell a short story about something that went wrong recently. Use 'like', 'erm', 'honestly', whatever you'd normally say.",
  "Explain to a friend how to get to your house, change your mind halfway, correct yourself.",
];

type Clone = { key: string; isDemo: boolean };

export default function VoiceLab() {
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [status, setStatus] = useState("");
  const [clones, setClones] = useState<Clone[]>([]);
  const recRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = () =>
    fetch("/api/voicelab").then((r) => r.json()).then((j) => setClones(j.clones ?? [])).catch(() => {});
  useEffect(() => {
    refresh();
  }, []);

  async function start() {
    setBlob(null);
    setStatus("");
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
    const rec = new MediaRecorder(st, { mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 128000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = () => {
      st.getTracks().forEach((t) => t.stop());
      setBlob(new Blob(chunks, { type: "audio/webm" }));
    };
    rec.start(1000);
    recRef.current = rec;
    setSecs(0);
    setRecording(true);
    timerRef.current = setInterval(() => setSecs((s) => s + 1), 1000);
  }

  function stop() {
    recRef.current?.stop();
    if (timerRef.current) clearInterval(timerRef.current);
    setRecording(false);
  }

  async function createClone() {
    if (!blob) return;
    const key = `clone_founder_v${clones.length + 1}`;
    setStatus("Creating the new clone (background noise removed)…");
    const r = await fetch(`/api/voicelab?key=${key}`, { method: "POST", body: blob });
    const j = await r.json();
    setStatus(j.ok ? `New clone ready: ${key}. Compare below.` : `Error: ${j.error}`);
    refresh();
  }

  async function use(key: string) {
    const r = await fetch("/api/voicelab", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ use: key }) });
    const j = await r.json();
    setStatus(j.ok ? `${key} is now the demo caller voice.` : `Error: ${j.error}`);
    refresh();
  }

  const mm = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-6">
      <div className="card space-y-3">
        <h1 className="text-2xl font-semibold">Make my voice clone more natural</h1>
        <p className="text-muted">
          The clone copies how you sound in the recording. Talk casually, like on the phone to a friend, for <b>2 to 3 minutes</b> in a quiet room.
          Don&apos;t read. Hesitations, &quot;um&quot;, laughs and corrections are good: the caller will copy them.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {PROMPTS.map((p) => <li key={p}>{p}</li>)}
        </ul>
      </div>

      <div className="card space-y-4">
        <div className="flex items-center gap-4">
          {!recording ? (
            <button className="btn-money text-lg" onClick={start}>● Record</button>
          ) : (
            <button className="btn-bad text-lg" onClick={stop}>■ Stop</button>
          )}
          <span className={`font-mono text-3xl ${secs >= 120 ? "text-money" : "text-foreground"}`}>{mm}</span>
          <span className="text-sm text-muted">{recording ? (secs < 120 ? "keep going… aim for 2:00+" : "great, stop whenever (3:00 max is plenty)") : ""}</span>
        </div>
        {blob && (
          <div className="space-y-3">
            <audio controls src={URL.createObjectURL(blob)} className="w-full" />
            <button className="btn-money" onClick={createClone} disabled={secs < 45}>Create new clone from this</button>
            {secs < 45 && <p className="text-xs text-bad">Too short: record at least 45 s (2 min is better).</p>}
          </div>
        )}
        {status && <p className="text-sm text-money">{status}</p>}
      </div>

      <div className="card space-y-3">
        <h2 className="text-xl font-semibold">Compare</h2>
        <p className="text-sm text-muted">Same line in each version of your voice. Pick the most natural one for the demo.</p>
        {clones.map((c) => (
          <div key={c.key} className="flex flex-wrap items-center gap-3 rounded-xl bg-white/5 p-3">
            <span className="w-56 font-mono text-sm">{c.key}{c.isDemo ? " ★ demo" : ""}</span>
            <audio controls preload="none" src={`/api/voicelab?preview=${c.key}`} className="flex-1" />
            {!c.isDemo && <button className="btn-ghost px-3 py-2 text-sm" onClick={() => use(c.key)}>Use for demo</button>}
          </div>
        ))}
      </div>
    </div>
  );
}
