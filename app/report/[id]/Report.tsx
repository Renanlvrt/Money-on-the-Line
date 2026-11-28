"use client";
// Call report in the friend's FrontDoor manager-portal design, filled with the real scored call.
import { useEffect, useState } from "react";
import { RUBRIC, type SkillId } from "@/lib/rubric";

interface Result {
  ready: boolean;
  notScored?: boolean;
  reason?: string;
  error?: string;
  score?: number;
  bySkill?: Record<SkillId, number>;
  fields?: Record<string, unknown>;
  summary?: string;
  durationSecs?: number;
  transcript?: { role: "agent" | "user"; text: string; t: number }[];
}
interface Call { id: string; kind: string; total: number; at: string; summary?: string; seeded?: boolean }

const KIND: Record<string, string> = { mystery: "Mystery call", drill: "Mock call", retest: "Re-test" };
const pill = (s: number) => (s >= 80 ? "pill pill-pass" : s >= 60 ? "pill pill-neutral" : "pill pill-warn");
const mmss = (t: number) => `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function Report({ id, receptionist, css }: { id: string; receptionist: string; css: string }) {
  const [r, setR] = useState<Result | null>(null);
  const [calls, setCalls] = useState<Call[]>([]);
  const [audio, setAudio] = useState(false);
  const q = `receptionist=${encodeURIComponent(receptionist)}`;

  useEffect(() => {
    let stop = false;
    const poll = async () => {
      for (let i = 0; i < 60 && !stop; i++) {
        try {
          const x = (await (await fetch(`/api/conversation/${id}?${q}&kind=mystery`)).json()) as Result;
          setR(x);
          if (x.ready || x.error) break;
        } catch {
          /* retry */
        }
        await new Promise((res) => setTimeout(res, 3000));
      }
      fetch(`/api/graph?${q}`).then((g) => g.json()).then((g) => setCalls(g.calls ?? [])).catch(() => {});
    };
    void poll();
    return () => {
      stop = true;
    };
  }, [id, q]);

  const f = r?.fields ?? {};
  const score = r?.score ?? 0;
  const list = [...calls].filter((c) => c.kind !== "drill").sort((a, b) => b.at.localeCompare(a.at));
  if (!list.some((c) => c.id === id)) list.unshift({ id, kind: "mystery", total: score, at: new Date().toISOString() });
  const wouldBook = f.would_book === true || f.would_book === "true";

  return (
    <div className="fdr">
      <style>{css}</style>
      <style>{`.fdr{position:fixed;inset:0;z-index:100;overflow:auto;background:var(--ground)}
        .fdr .view-panel.show{display:block}.fdr .inspector-pane.show{display:flex}
        .fdr .ledger-row{text-decoration:none;color:inherit}.fdr .ledger-row.active{background:var(--accent-tint)}
        .fdr .nav-item{text-decoration:none}.fdr .nav-item.active{background:var(--accent-tint);color:var(--accent)}
        .fdr .fd-actions{display:flex;flex-wrap:wrap;gap:10px}
        .fdr .fd-act{display:inline-flex;align-items:center;gap:8px;padding:11px 18px;border-radius:999px;border:1px solid var(--accent);background:var(--accent);color:#F5F5F2;font:inherit;font-weight:600;font-size:14px;cursor:pointer;text-decoration:none}
        .fdr .fd-act.ghost{background:transparent;color:var(--accent)}
        .fdr .big-score{font-size:56px;font-weight:700;letter-spacing:-.04em;line-height:1}
        .fdr audio{width:100%}`}</style>
      <div className="app-shell">
        <aside className="sidebar">
          <div>
            <div className="brand-block">
              <div className="biz-avatar">DS</div>
              <div>
                <div className="biz-meta-title">Durham Smile Studio</div>
                <div className="biz-meta-sub">Private &amp; Mixed · Durham, UK</div>
              </div>
            </div>
            <nav className="nav-list" aria-label="Manager Navigation">
              <a className="nav-item active" href={`/report/${id}?${q}`}><span>Reports</span></a>
              <a className="nav-item" href="/dashboard"><span>Tracker</span></a>
              <a className="nav-item" href="/sim"><span>Live demo call</span></a>
            </nav>
          </div>
          <div className="sidebar-footer">
            <a className="switch-link" href="/frontdoor/staff-training.html"><span>Staff Learning Portal</span><span>→</span></a>
            <div className="status-line"><span className="status-dot" /><span>PECR Reg 19 &amp; ICO Notice Active</span></div>
          </div>
        </aside>

        <main className="main-stage">
          <section className="view-panel show">
            <div className="page-head">
              <div>
                <h1>Reports</h1>
                <p className="sub">Unannounced mystery-patient calls, scored on the 8-skill front-desk rubric.</p>
              </div>
              {r?.ready && !r.notScored && <span className={`${pill(score)} tabular`}>Latest Score: {score} / 100</span>}
            </div>

            <div className="ledger-grid">
              <div className="ledger-list">
                <div className="ledger-head"><span>Report</span><span>Date</span></div>
                {list.map((c) => (
                  <a key={c.id} className={`ledger-row ${c.id === id ? "active" : ""}`} href={c.seeded || c.id.startsWith("seed") ? undefined : `/report/${c.id}?${q}`}>
                    <div className="row-main">
                      <div>
                        <div className="row-title">{KIND[c.kind] ?? c.kind}{c.id === id ? " · this call" : ""}</div>
                        <div className="row-sub">{(c.summary || "Front-desk enquiry call").slice(0, 70)}</div>
                      </div>
                      <span className={`${pill(c.id === id ? score : c.total)} tabular`}>{c.id === id && !r?.ready ? "…" : `${c.id === id ? score : c.total} / 100`}</span>
                    </div>
                    <div className="row-date tabular">{day(c.at)}</div>
                  </a>
                ))}
              </div>

              <aside className="inspector" aria-label="Criterion Breakdown">
                <div className="inspector-pane show">
                  {!r && <p className="inspector-meta">Loading…</p>}
                  {r && !r.ready && !r.error && <div><h2>Scoring the call…</h2><p className="inspector-meta">The AI is analysing the transcript. This takes about 20–40 seconds.</p></div>}
                  {r?.error && <div className="diagnostic-box"><span className="diagnostic-title">Error</span>{r.error}</div>}
                  {r?.notScored && <div className="diagnostic-box"><span className="diagnostic-title">Not scored</span>{r.reason}</div>}
                  {r?.ready && !r.notScored && (
                    <>
                      <div>
                        <h2>Mystery Call · {score} / 100</h2>
                        <p className="inspector-meta">{day(new Date().toISOString())} · {r.durationSecs ? `${mmss(r.durationSecs)} call` : "call"} · {wouldBook ? "Caller would book" : "Caller likely to ring a competitor"}</p>
                      </div>
                      <div className="rubric-section">
                        <h3>8-Skill Front-Desk Rubric</h3>
                        <ul className="rubric-list tabular">
                          {RUBRIC.map((s, i) => {
                            const v = r.bySkill?.[s.id] ?? 0;
                            const pct = Math.round((v / s.max) * 100);
                            return (
                              <li key={s.id} className="rubric-item">
                                <span><span className="mono">D{i + 1}</span> {s.label}</span>
                                <strong>{v} / {s.max}</strong>
                                <div className="rubric-track"><div className={`rubric-fill ${pct < 75 ? "warn" : ""}`} style={{ width: `${pct}%` }} /></div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                      {Boolean(f.worst_moment_quote) && (
                        <div className="diagnostic-box"><span className="diagnostic-title">What went wrong</span>&ldquo;{String(f.worst_moment_quote)}&rdquo;</div>
                      )}
                      {Boolean(f.coaching_tip) && (
                        <div className="diagnostic-box"><span className="diagnostic-title">Coaching tip</span>{String(f.coaching_tip)}</div>
                      )}
                      {(r.transcript?.length ?? 0) > 0 && (
                        <div className="rubric-section">
                          <h3>Transcript</h3>
                          <div className="transcript-box">
                            {r.transcript!.map((t, i) => (
                              <div key={i} className="turn-line">
                                <span className="turn-speaker">{t.role === "agent" ? "Caller (AI)" : "Receptionist"} · {mmss(t.t)}</span>
                                <span>&ldquo;{t.text}&rdquo;</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="rubric-section">
                        <h3>Recording</h3>
                        <audio controls src={`/api/conversation/${id}/audio`} />
                      </div>
                      <div className="fd-actions">
                        <a className="fd-act" href={`/lesson/${id}?${q}`}>Training lesson</a>
                        <a className="fd-act ghost" href={`/drill/${id}?${q}`}>Mock call</a>
                        {!audio && <button className="fd-act ghost" onClick={() => setAudio(true)}>▶ How it should have gone</button>}
                      </div>
                      {audio && <audio controls autoPlay src={`/api/ideal?id=${id}`} />}
                    </>
                  )}
                </div>
              </aside>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
