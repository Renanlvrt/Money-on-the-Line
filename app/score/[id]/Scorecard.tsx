"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { RUBRIC, type SkillId } from "@/lib/rubric";

interface Result {
  ready: boolean;
  status: string;
  error?: string;
  notScored?: boolean;
  summary?: string;
  reason?: string;
  score?: number;
  bySkill?: Record<SkillId, number>;
  fields?: Record<string, unknown>;
  evaluations?: Record<string, string>;
  durationSecs?: number;
  transcript?: { role: string; text: string; t: number }[];
}

const RISK_WEIGHT: Record<string, number> = { low: 0.1, medium: 0.3, high: 0.6 };
const ENQUIRIES_PER_MONTH = 4; // similar private-treatment enquiries a month (estimate shown on screen)
const TREATMENT_VALUE = 3500;

export default function Scorecard({ id, receptionist, kind = "mystery", from }: { id: string; receptionist: string; kind?: string; from?: string }) {
  const [r, setR] = useState<Result | null>(null);
  const [before, setBefore] = useState<number | null>(null);

  useEffect(() => {
    if (!from) return;
    fetch(`/api/conversation/${from}?receptionist=${encodeURIComponent(receptionist)}&kind=mystery`)
      .then((x) => x.json())
      .then((j) => typeof j.score === "number" && setBefore(j.score))
      .catch(() => {});
  }, [from, receptionist]);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      const res = await fetch(`/api/conversation/${id}?receptionist=${encodeURIComponent(receptionist)}&kind=${kind}`);
      const j = (await res.json()) as Result;
      if (stop) return;
      setR(j);
      if (!j.ready && !j.error) setTimeout(tick, 2500);
    };
    tick();
    return () => { stop = true; };
  }, [id, receptionist, kind]);

  if (!r || !r.ready)
    return (
      <div className="card mx-auto max-w-xl text-center">
        <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-money/20 border-t-money" />
        <p className="text-lg font-semibold">Scoring the call…</p>
        <p className="mt-1 text-sm text-muted">{r?.error ?? `OpenAI GPT (via ElevenLabs) is grading 8 skills, quotes and a training plan. Status: ${r?.status ?? "fetching"}`}</p>
      </div>
    );

  if (r.notScored)
    return (
      <div className="card mx-auto max-w-xl text-center">
        <p className="text-lg font-semibold">Call not scored</p>
        <p className="mt-2 text-muted">{r.reason}</p>
        <Link className="btn-money mt-6" href="/">Try again</Link>
      </div>
    );

  if (kind === "drill") {
    const fd = r.fields ?? {};
    const after = r.score ?? 0;
    return (
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <section className="card text-center">
            <p className="label">Mock call score</p>
            {before !== null ? (
              <div className="flex items-center justify-center gap-4">
                <span className="text-5xl font-bold tabular-nums text-muted line-through decoration-2">{before}</span>
                <span className="text-3xl text-muted">→</span>
                <span className={`text-7xl font-bold tabular-nums ${after >= before ? "text-money" : "text-warn"}`}>{after}</span>
              </div>
            ) : (
              <p className="text-7xl font-bold tabular-nums text-money">{after}</p>
            )}
            <p className="mt-2 text-muted">{before !== null ? (after > before ? `+${after - before} points after one practice` : "Keep practising") : "/ 100"}</p>
          </section>
          <section className="card space-y-3">
            <p className="label">Coach feedback</p>
            <p className="text-lg">{String(fd.drill_feedback ?? r.summary ?? "")}</p>
            {Boolean(fd.still_struggling_with) && (
              <>
                <p className="label pt-2">Still to work on</p>
                <p className="text-muted">{String(fd.still_struggling_with)}</p>
              </>
            )}
            <div className="flex flex-wrap gap-3 pt-3">
              {from && <Link className="btn-money" href={`/drill/${from}?receptionist=${encodeURIComponent(receptionist)}`}>Practise again</Link>}
              <Link className="btn-ghost" href="/dashboard">Skill map</Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  const f = r.fields ?? {};
  const score = r.score ?? 0;
  const risk = String(f.competitor_risk ?? "medium");
  const atRisk = Math.round(ENQUIRIES_PER_MONTH * (RISK_WEIGHT[risk] ?? 0.3) * TREATMENT_VALUE);
  const color = score >= 80 ? "text-money" : score >= 60 ? "text-warn" : "text-bad";

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <section className="card text-center">
          <p className="label">Front-desk score</p>
          <p className={`text-7xl font-bold tabular-nums ${color}`}>{score}</p>
          <p className="text-muted">/ 100</p>
          <div className="mt-6 grid grid-cols-2 gap-3 text-left text-sm">
            <div className="rounded-xl bg-white/5 p-3">
              <p className="label">Would book?</p>
              <p className={`text-lg font-semibold ${f.would_book ? "text-money" : "text-bad"}`}>{f.would_book ? "Yes" : "No"}</p>
            </div>
            <div className="rounded-xl bg-white/5 p-3">
              <p className="label">Rings competitor</p>
              <p className={`text-lg font-semibold capitalize ${risk === "high" ? "text-bad" : risk === "medium" ? "text-warn" : "text-money"}`}>{risk}</p>
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-bad/30 bg-bad/10 p-4 text-left">
            <p className="label">Revenue at risk (est.)</p>
            <p className="text-3xl font-bold text-bad">£{atRisk.toLocaleString("en-GB")}<span className="text-base font-normal text-muted"> / month</span></p>
            <p className="mt-1 text-xs text-muted">{ENQUIRIES_PER_MONTH} similar enquiries/mo × {Math.round((RISK_WEIGHT[risk] ?? 0.3) * 100)}% lost × £{TREATMENT_VALUE.toLocaleString("en-GB")} treatment</p>
          </div>
          <audio className="mt-4 w-full" controls src={`/api/conversation/${id}/audio`} />
        </section>

        <section className="card space-y-3">
          <p className="label">Breakdown</p>
          {RUBRIC.map((item) => {
            const v = r.bySkill?.[item.id] ?? 0;
            const pct = Math.round((100 * v) / item.max);
            return (
              <div key={item.id}>
                <div className="flex justify-between text-sm"><span>{item.label}</span><span className="tabular-nums text-muted">{v}/{item.max}</span></div>
                <div className="mt-1 h-2 rounded-full bg-white/5">
                  <div className={`h-2 rounded-full ${pct >= 70 ? "bg-money" : pct >= 40 ? "bg-warn" : "bg-bad"}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
          <div className="grid gap-3 pt-3 sm:grid-cols-2">
            {Boolean(f.worst_moment_quote) && (
              <div className="rounded-xl border border-bad/30 bg-bad/5 p-3 text-sm"><p className="label text-bad">Cost you the booking</p>“{String(f.worst_moment_quote)}”</div>
            )}
            {Boolean(f.best_moment_quote) && (
              <div className="rounded-xl border border-money/30 bg-money/5 p-3 text-sm"><p className="label text-money">Best moment</p>“{String(f.best_moment_quote)}”</div>
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <p className="label">Coaching tip</p>
          <p className="text-lg">{String(f.coaching_tip ?? "")}</p>
          <p className="label mt-5">Training plan</p>
          <p className="whitespace-pre-line text-muted">{String(f.training_plan ?? "")}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className="btn-money" href={`/lesson/${id}?receptionist=${encodeURIComponent(receptionist)}`}>Lesson &amp; mock call →</Link>
            <Link className="btn-ghost" href="/dashboard">Skill graph</Link>
            <Link className="btn-ghost" href="/">New mystery call</Link>
          </div>
        </section>
        <section className="card max-h-[420px] overflow-y-auto">
          <p className="label">Transcript {r.durationSecs ? `· ${r.durationSecs}s` : ""}</p>
          <p className="mb-3 text-xs text-muted">Undetected as AI: {r.evaluations?.stayed_undetected === "success" ? "✅ yes" : r.evaluations?.stayed_undetected ?? "?"}</p>
          {(r.transcript ?? []).map((t, i) => (
            <p key={i} className="mb-2 text-sm">
              <span className="font-mono text-xs text-muted">{Math.floor(t.t / 60)}:{String(t.t % 60).padStart(2, "0")} </span>
              <span className={t.role === "agent" ? "text-money" : "text-foreground"}>{t.role === "agent" ? "Patient" : "Reception"}:</span> {t.text}
            </p>
          ))}
        </section>
      </div>
    </div>
  );
}
