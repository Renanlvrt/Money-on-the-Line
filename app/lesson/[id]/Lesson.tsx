"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { RUBRIC, type SkillId } from "@/lib/rubric";

interface Result {
  ready: boolean;
  error?: string;
  notScored?: boolean;
  score?: number;
  bySkill?: Record<SkillId, number>;
  fields?: Record<string, unknown>;
}

export default function Lesson({ id, receptionist }: { id: string; receptionist: string }) {
  const [r, setR] = useState<Result | null>(null);
  const [audioState, setAudioState] = useState<"idle" | "loading" | "ready" | "error">("idle");

  useEffect(() => {
    fetch(`/api/conversation/${id}?receptionist=${encodeURIComponent(receptionist)}&kind=mystery`).then((x) => x.json()).then(setR).catch(() => {});
  }, [id, receptionist]);

  if (!r) return <p className="text-muted">Loading lesson…</p>;
  if (!r.ready || r.notScored) return <div className="card">This call has no lesson yet. <Link className="text-money" href={`/score/${id}`}>Back to the scorecard</Link></div>;

  const f = r.fields ?? {};
  const gaps = [...RUBRIC]
    .map((item) => ({ item, pct: (r.bySkill?.[item.id] ?? 0) / item.max }))
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 3);
  const rewrite = String(f.ideal_rewrite ?? "")
    .split(/\n|(?=(?:RECEPTIONIST|PATIENT)\s*:)/i)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="card">
        <p className="text-sm text-money">Lesson · 3 minutes</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Win the call you just lost.</h1>
        <p className="mt-2 text-muted">Your score was <b className="text-foreground">{r.score}/100</b>. Here are the three moments to fix, how they should sound, then a mock call to practise.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {gaps.map(({ item, pct }, i) => (
          <div key={item.id} className="card">
            <p className="label">Fix #{i + 1} · {Math.round(pct * 100)}%</p>
            <p className="text-lg font-semibold">{item.label}</p>
            <p className="mt-2 text-sm text-muted">{item.description}</p>
            <p className="mt-3 rounded-xl bg-money/10 p-3 text-sm">💡 {item.tip}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-3">
          <p className="label">What cost you the booking</p>
          {Boolean(f.worst_moment_quote) && <p className="rounded-xl border border-bad/30 bg-bad/5 p-3">“{String(f.worst_moment_quote)}”</p>}
          <p className="label pt-2">Coach&apos;s tip</p>
          <p>{String(f.coaching_tip ?? "")}</p>
        </div>
        <div className="card space-y-3">
          <p className="label">How it should have gone</p>
          <div className="space-y-2 text-sm">
            {rewrite.map((l, i) => (
              <p key={i} className={l.toUpperCase().startsWith("RECEPTIONIST") ? "text-money" : ""}>{l}</p>
            ))}
          </div>
          {audioState === "idle" && <button className="btn-ghost" onClick={() => setAudioState("loading")}>▶ Hear it (two voices)</button>}
          {audioState !== "idle" && (
            <audio
              className="w-full"
              controls
              autoPlay
              src={`/api/ideal?id=${id}`}
              onCanPlay={() => setAudioState("ready")}
              onError={() => setAudioState("error")}
            />
          )}
          {audioState === "loading" && <p className="text-xs text-muted">Generating the ideal call with ElevenLabs Text to Dialogue…</p>}
          {audioState === "error" && <p className="text-xs text-bad">Could not generate the audio for this call.</p>}
        </div>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-lg font-semibold">Ready to practise?</p>
          <p className="text-sm text-muted">A 2-minute mock call with the AI coach. You know it&apos;s AI; it plays the same patient and pushes on your weak spot, then gives instant feedback.</p>
        </div>
        <Link className="btn-money text-lg" href={`/drill/${id}?receptionist=${encodeURIComponent(receptionist)}`}>🎧 Give me a mock call</Link>
      </div>
    </div>
  );
}
