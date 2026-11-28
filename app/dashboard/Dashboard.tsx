"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

interface Skill { id: string; label: string; max: number; tip: string; mastery?: number }
interface Call { id: string; kind: string; total: number; at: string; summary?: string; seeded?: boolean }
interface GraphView {
  receptionists: { id: string; label: string }[];
  receptionistId: string;
  skills: Skill[];
  context: { focus: string; weak_skills: string; last_score: string };
  calls: Call[];
}

const KIND_LABEL: Record<string, string> = { mystery: "Mystery call", drill: "Mock call", retest: "Re-test" };

export default function Dashboard() {
  const [who, setWho] = useState("receptionist:sarah");
  const [g, setG] = useState<GraphView | null>(null);

  useEffect(() => {
    fetch(`/api/graph?receptionist=${encodeURIComponent(who)}`).then((r) => r.json()).then(setG).catch(() => {});
  }, [who]);

  if (!g) return <p className="text-muted">Loading…</p>;

  const calls = [...g.calls].sort((a, b) => a.at.localeCompare(b.at));
  const tests = calls.filter((c) => c.kind !== "drill");
  const last = tests[tests.length - 1];
  const prev = tests[tests.length - 2];
  const dropped = last && prev && last.total < prev.total;
  const maxW = 560, h = 140;
  const pts = calls.map((c, i) => [calls.length > 1 ? (i / (calls.length - 1)) * maxW : maxW / 2, h - (c.total / 100) * h] as const);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-money">Durham Smile Studio · Full plan (£149/mo)</p>
          <h1 className="text-3xl font-semibold tracking-tight">Front-desk dashboard</h1>
        </div>
        <select className="input w-auto" value={who} onChange={(e) => setWho(e.target.value)}>
          {g.receptionists.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
      </div>

      {dropped && (
        <div className="card flex flex-wrap items-center justify-between gap-4 border-warn/40 bg-warn/10">
          <p>
            ⚠️ <b>Score dropped</b> from {prev.total} to {last.total} on the last unannounced test. Book a refresher: 3 lessons + 2 mock calls.
          </p>
          <button className="btn-money">Add refresher training · £49</button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="card">
          <p className="label">Skill map (mastery from every scored call and drill)</p>
          <div className="mt-3 space-y-3">
            {g.skills.map((s) => {
              const m = Math.round(s.mastery ?? 0);
              const weak = g.context.focus.toLowerCase() === s.label.toLowerCase();
              return (
                <div key={s.id}>
                  <div className="flex justify-between text-sm">
                    <span>{s.label}{weak && <span className="ml-2 rounded-full bg-bad/15 px-2 py-0.5 text-[10px] uppercase text-bad">next focus</span>}</span>
                    <span className="tabular-nums text-muted">{m}%</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-white/5">
                    <div className={`h-2 rounded-full ${m >= 70 ? "bg-money" : m >= 40 ? "bg-warn" : "bg-bad"}`} style={{ width: `${m}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card space-y-4">
          <div>
            <p className="label">Next unannounced mystery call</p>
            <p className="text-lg font-semibold">Tue 14:10 (quiet time)</p>
            <p className="text-sm text-muted">The caller will push on <b className="text-foreground">{g.context.focus}</b>, the weakest skill in the graph.</p>
          </div>
          <div>
            <p className="label">Weak spots</p>
            <p className="text-sm">{g.context.weak_skills}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link className="btn-money" href="/">Run a mystery call now</Link>
            {last && <Link className="btn-ghost" href={`/drill/${last.id}?receptionist=${encodeURIComponent(who)}`}>Mock call</Link>}
          </div>
        </section>
      </div>

      <section className="card">
        <p className="label">Score history</p>
        <svg viewBox={`-10 -10 ${maxW + 20} ${h + 30}`} className="mt-2 w-full max-w-3xl">
          <line x1={0} x2={maxW} y1={h - 0.8 * h} y2={h - 0.8 * h} className="chart-stroke" stroke="#2ee59d" strokeOpacity={0.25} strokeDasharray="4 4" />
          <polyline className="chart-stroke" fill="none" stroke="#2ee59d" strokeWidth={2.5} points={pts.map((p) => p.join(",")).join(" ")} />
          {pts.map(([x, y], i) => (
            <g key={i}>
              <circle className={`chart-dot ${calls[i].kind === "drill" ? "drill" : ""}`} cx={x} cy={y} r={5} fill={calls[i].kind === "drill" ? "#ffb547" : "#2ee59d"} />
              <text x={x} y={y - 10} textAnchor="middle" fontSize={11} className="chart-text" fill="#e8edf2">{calls[i].total}</text>
            </g>
          ))}
        </svg>
        <p className="mt-1 text-xs text-muted">● green = mystery call / re-test · ● amber = mock call · dashed = target 80</p>
        <div className="mt-4 divide-y divide-line">
          {[...calls].reverse().map((c) => (
            <div key={c.id} className="flex items-center justify-between py-2 text-sm">
              <span>{KIND_LABEL[c.kind] ?? c.kind} · {new Date(c.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
              <span className="flex items-center gap-4">
                <span className="tabular-nums font-semibold">{c.total}/100</span>
                {!c.seeded && !c.id.startsWith("seed") && <Link className="text-money" href={`/score/${c.id}?receptionist=${encodeURIComponent(who)}&kind=${c.kind}`}>report →</Link>}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
