"use client";
// Browser-only demo: a phone mock-up rings with an unannounced AI mystery patient.
// The receptionist answers on screen and talks to the laptop; Alex answers through the laptop speakers. No phone involved.
import { useEffect, useRef, useState } from "react";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { DEMO_CALLER } from "@/lib/personas";
import { RUBRIC, type SkillId } from "@/lib/rubric";

type Line = { role: "agent" | "user"; text: string };
type Phase = "idle" | "ringing" | "connecting" | "live" | "scoring" | "scored";
interface Session {
  signedUrl: string;
  dynamicVariables: Record<string, string | number>;
  firstMessage: string;
  tts?: { modelId: string; stability: number; similarityBoost: number; speed?: number };
  voice?: { voiceId: string };
  plan: { scenario: { label: string; treatment: string }; persona: { name: string; age: number; area: string }; focus: string };
}
interface Result { ready: boolean; notScored?: boolean; score?: number; bySkill?: Record<SkillId, number>; fields?: Record<string, unknown> }

const RECEPTIONIST = "receptionist:sarah";
const CALLER_ID = "+44 7700 900 418";

export default function SimWrapper() {
  // The mic is muted while the phone rings (the caller connects in the background), unmuted on Answer.
  const [muted, setMuted] = useState(true);
  return (
    <ConversationProvider isMuted={muted} onMutedChange={setMuted}>
      <Sim setMuted={setMuted} />
    </ConversationProvider>
  );
}

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/** UK double ring (400 + 450 Hz, 0.4 s on, 0.2 s off, 0.4 s on, 2 s off). */
function startRingtone(): () => void {
  const ctx = new AudioContext();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  for (const f of [400, 450]) {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    o.connect(gain);
    o.start();
  }
  const ring = () => {
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.setValueAtTime(0, t + 0.4);
    gain.gain.setValueAtTime(0.12, t + 0.6);
    gain.gain.setValueAtTime(0, t + 1.0);
  };
  ring();
  const timer = setInterval(ring, 3000);
  return () => {
    clearInterval(timer);
    ctx.close().catch(() => {});
  };
}

function Sim({ setMuted }: { setMuted: (m: boolean) => void }) {
  const now = useClock();
  const [phase, setPhase] = useState<Phase>("idle");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState("");
  const [secs, setSecs] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [convId, setConvId] = useState("");
  const sessionRef = useRef<Promise<Session> | null>(null);
  const [plan, setPlan] = useState<Session["plan"] | null>(null);
  const stopRingRef = useRef<(() => void) | null>(null);
  const idRef = useRef("");
  const endedRef = useRef(false);
  const phaseRef = useRef<Phase>("idle");
  const answeredRef = useRef(false);
  const declinedRef = useRef(false);
  const [vol, setVol] = useState({ in: 0, out: 0 });
  const scrollRef = useRef<HTMLDivElement>(null);

  const conversation = useConversation({
    onMessage: (m) => {
      const role = (m as { role?: string; source?: string }).role === "agent" || (m as { source?: string }).source === "ai" ? "agent" : "user";
      setLines((ls) => [...ls, { role, text: m.message }]);
    },
    onDisconnect: () => void finish(),
    onError: (msg) => setError(String(msg)),
  });

  useEffect(() => {
    phaseRef.current = phase;
    if (phase !== "live") return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    // Live voice meter so the screen reacts the moment the receptionist speaks.
    let raf = 0;
    const loop = () => {
      try {
        setVol({ in: conversation.getInputVolume(), out: conversation.getOutputVolume() });
      } catch {
        /* not connected */
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      clearInterval(t);
      cancelAnimationFrame(raf);
    };
  }, [phase, conversation]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [lines]);

  useEffect(() => () => stopRingRef.current?.(), []);

  function trigger() {
    setError("");
    setLines([]);
    setResult(null);
    setSecs(0);
    setConvId("");
    endedRef.current = false;
    answeredRef.current = false;
    declinedRef.current = false;
    idRef.current = "";
    setMuted(true);
    // Prepare and connect the caller while the phone rings (mic muted, sound off), so answering is instant.
    sessionRef.current = fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "mystery", receptionistId: RECEPTIONIST, ...DEMO_CALLER }),
    }).then(async (r) => {
      const s = (await r.json()) as Session & { error?: string };
      if (s.error) throw new Error(s.error);
      setPlan(s.plan);
      return s;
    });
    sessionRef.current.then((s) => {
      if (declinedRef.current) return;
      conversation.startSession({
        signedUrl: s.signedUrl,
        connectionType: "websocket",
        dynamicVariables: s.dynamicVariables,
        // The receptionist speaks first ("Durham Smile Studio, Sarah speaking"), so Alex waits for them.
        overrides: { agent: { firstMessage: "" }, tts: s.voice ? { voiceId: s.voice.voiceId, ...(s.tts ?? {}) } : undefined },
        onConnect: () => {
          idRef.current = conversation.getId();
          if (declinedRef.current) { conversation.endSession(); return; }
          if (answeredRef.current) goLive();
          else conversation.setVolume({ volume: 0 });
        },
      });
    }).catch((e) => setError((e as Error).message));
    // Ask for the mic now (not on Answer) so there is no permission delay later.
    navigator.mediaDevices.getUserMedia({ audio: true }).then((st) => st.getTracks().forEach((t) => t.stop())).catch(() => {});
    stopRingRef.current = startRingtone();
    setPhase("ringing");
  }

  function goLive() {
    conversation.setVolume({ volume: 1 });
    setMuted(false);
    setSecs(0);
    setPhase("live");
  }

  function decline() {
    stopRingRef.current?.();
    declinedRef.current = true;
    endedRef.current = true;
    try { conversation.endSession(); } catch { /* not connected yet */ }
    setPhase("idle");
  }

  function answer() {
    stopRingRef.current?.();
    answeredRef.current = true;
    if (idRef.current) goLive(); // already connected in the background: instant
    else setPhase("connecting");
  }

  function hangUp() {
    try {
      if (!idRef.current) idRef.current = conversation.getId();
      conversation.endSession();
    } catch {
      /* not started */
    }
    void finish();
  }

  async function finish() {
    if (endedRef.current) return;
    endedRef.current = true;
    stopRingRef.current?.();
    if (!answeredRef.current) { setPhase("idle"); return; } // never answered: nothing to score
    const id = idRef.current;
    if (!id) return setPhase("idle");
    setConvId(id);
    setPhase("scoring");
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      try {
        const r = (await (await fetch(`/api/conversation/${id}?receptionist=${encodeURIComponent(RECEPTIONIST)}&kind=mystery`)).json()) as Result;
        if (r.ready || r.notScored) {
          setResult(r);
          setPhase("scored");
          return;
        }
      } catch {
        /* keep polling */
      }
    }
    setError("Scoring is taking longer than usual. Open the full report.");
    setPhase("scored");
  }

  const time = now ? now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
  const date = now ? now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) : "";
  const mmss = `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
  const report = convId ? `/report/${convId}?receptionist=${encodeURIComponent(RECEPTIONIST)}` : "";

  return (
    <div className="fd">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" precedence="default" />
      <style>{CSS}</style>

      <header className="fd-top">
        <div className="fd-brand"><span className="fd-mark">F</span> FrontDoor</div>
        <nav className="fd-nav">
          <a href="/frontdoor/manager-portal.html">Manager portal</a>
          <a href="/frontdoor/staff-training.html">Staff training</a>
          <a href="/dashboard">Dashboard</a>
        </nav>
      </header>

      <main className="fd-grid">
        {/* Left: the story */}
        <section className="fd-pane fd-dark">
          <span className="fd-badge">● Live demo · unannounced mystery call</span>
          <h1>Every call is a booking. Or a patient lost to the practice down the road.</h1>
          <p className="fd-lead">
            FrontDoor rings your reception at a quiet time as a realistic new patient: a new voice, a new story, every time.
            Staff know test calls happen this term, never which one. Afterwards the call is scored /100 and turned into training.
          </p>
          <ol className="fd-steps">
            <li className={phase === "idle" ? "on" : "done"}><b>1</b> The phone rings: an unknown mobile</li>
            <li className={phase === "ringing" || phase === "connecting" ? "on" : phase === "live" || phase === "scoring" || phase === "scored" ? "done" : ""}><b>2</b> Reception answers as usual</li>
            <li className={phase === "live" ? "on" : phase === "scoring" || phase === "scored" ? "done" : ""}><b>3</b> The AI patient asks to book an appointment</li>
            <li className={phase === "scoring" || phase === "scored" ? "on" : ""}><b>4</b> Scored /100 with a coaching plan</li>
          </ol>
          {phase === "idle" && (
            <button className="fd-btn fd-btn-light" onClick={trigger}>📞 Start the mystery call</button>
          )}
          {phase === "ringing" && <p className="fd-hint">The reception phone is ringing. Answer it on the phone →</p>}
          {(phase === "live" || phase === "connecting") && <p className="fd-hint">Speak to the laptop as the receptionist: &ldquo;Durham Smile Studio, Sarah speaking, how can I help?&rdquo;</p>}
          {error && <p className="fd-error">{error}</p>}
        </section>

        {/* Middle: the phone */}
        <section className="fd-pane fd-phone-pane">
          <div className={`fd-phone ${phase === "ringing" ? "ringing" : ""}`}>
            <div className="fd-notch" />
            <div className="fd-status"><span>{time}</span><span>▮▮▮ 5G ▭</span></div>

            {phase === "idle" && (
              <div className="fd-screen fd-lock">
                <p className="fd-lock-date">{date}</p>
                <p className="fd-lock-time">{time}</p>
                <div className="fd-widget">
                  <p className="fd-widget-title">Durham Smile Studio · Reception</p>
                  <p>Front desk open · quiet period</p>
                </div>
              </div>
            )}

            {phase === "ringing" && (
              <div className="fd-screen fd-incoming">
                <p className="fd-call-label">incoming call · mobile</p>
                <div className="fd-avatar">?</div>
                <p className="fd-caller">{CALLER_ID}</p>
                <p className="fd-sub">Unknown · North East</p>
                <div className="fd-actions">
                  <button className="fd-round fd-decline" onClick={decline} aria-label="Decline">✕</button>
                  <button className="fd-round fd-answer" onClick={answer} aria-label="Answer">✆</button>
                </div>
                <div className="fd-actions-labels"><span>Decline</span><span>Answer</span></div>
              </div>
            )}

            {(phase === "connecting" || phase === "live") && (
              <div className="fd-screen fd-incall">
                <p className="fd-call-label">{phase === "connecting" ? "connecting…" : mmss}</p>
                <div className={`fd-avatar ${conversation.isSpeaking ? "speaking" : ""}`}>?</div>
                <p className="fd-caller">{CALLER_ID}</p>
                <p className="fd-sub">{phase === "live" ? (conversation.isSpeaking ? "caller speaking…" : vol.in > 0.04 ? "you're speaking…" : secs < 3 ? "connected · say hello" : "listening…") : " "}</p>
                <div className="fd-wave">{Array.from({ length: 18 }).map((_, i) => {
                  const lvl = conversation.isSpeaking ? Math.max(vol.out, 0.25) : vol.in;
                  const shape = 0.45 + 0.55 * Math.abs(Math.sin(i * 1.7 + secs));
                  return <i key={i} style={{ height: `${6 + Math.min(1, lvl * 2.2) * 30 * shape}px`, background: conversation.isSpeaking ? "var(--botanical-muted)" : lvl > 0.04 ? "#7fd1a8" : undefined }} />;
                })}</div>
                <div className="fd-keys">
                  {["mute", "keypad", "speaker", "add", "FaceTime", "contacts"].map((k) => <span key={k}><i />{k}</span>)}
                </div>
                <button className="fd-round fd-decline fd-end" onClick={hangUp} aria-label="End call">✕</button>
              </div>
            )}

            {(phase === "scoring" || phase === "scored") && (
              <div className="fd-screen fd-ended">
                <p className="fd-call-label">call ended · {mmss}</p>
                <div className="fd-avatar">✓</div>
                <p className="fd-caller">Thanks for calling</p>
                <p className="fd-sub">{phase === "scoring" ? "FrontDoor is scoring the call…" : "Report ready"}</p>
              </div>
            )}
            <div className="fd-homebar" />
          </div>
        </section>

        {/* Right: what the manager sees */}
        <section className="fd-pane fd-light">
          <p className="fd-eyebrow">Manager view · live</p>
          {phase !== "scored" && (
            <>
              <h2>Live transcript</h2>
              <div className="fd-transcript" ref={scrollRef}>
                {lines.length === 0 && <p className="fd-muted">{phase === "idle" ? "Start the call. The conversation appears here as it happens." : "Waiting for the receptionist to say hello…"}</p>}
                {lines.map((l, i) => (
                  <div key={i} className={`fd-bubble ${l.role}`}>
                    <span>{l.role === "agent" ? "Mystery patient (AI)" : "Receptionist"}</span>
                    {l.text}
                  </div>
                ))}
              </div>
              {plan && phase !== "idle" && (
                <div className="fd-card">
                  <p className="fd-mono">Hidden from reception</p>
                  <p><b>{plan.persona.name}</b>, {plan.persona.age}, {plan.persona.area}</p>
                  <p className="fd-muted">{plan.scenario.label} · pushing on <b>{plan.focus}</b></p>
                </div>
              )}
              {phase === "scoring" && <div className="fd-card"><p className="fd-mono">Scoring</p><p>Analysing the call against the 8-skill rubric…</p><div className="fd-bar"><i className="fd-indeterminate" /></div></div>}
            </>
          )}
          {phase === "scored" && <Scored result={result} report={report} convId={convId} onAgain={trigger} />}
        </section>
      </main>
    </div>
  );
}

function Scored({ result, report, convId, onAgain }: { result: Result | null; report: string; convId: string; onAgain: () => void }) {
  const f = result?.fields ?? {};
  const score = result?.score ?? 0;
  const gaps = result?.bySkill
    ? [...RUBRIC].map((r) => ({ r, pct: (result.bySkill![r.id] ?? 0) / r.max })).sort((a, b) => a.pct - b.pct)
    : [];
  return (
    <div className="fd-scored">
      <h2>Call score</h2>
      {result?.ready ? (
        <>
          <div className="fd-score">
            <span className={score >= 80 ? "good" : score >= 60 ? "mid" : "bad"}>{score}</span><small>/100</small>
            <p>{f.would_book === true || f.would_book === "true" ? "✓ This caller would book" : "✕ This caller would likely ring a competitor"}</p>
          </div>
          <div className="fd-skills">
            {gaps.map(({ r, pct }) => (
              <div key={r.id}>
                <p><span>{r.label}</span><span className="fd-mono">{Math.round(pct * 100)}%</span></p>
                <div className="fd-bar"><i style={{ width: `${Math.round(pct * 100)}%`, background: pct >= 0.7 ? "var(--accent)" : pct >= 0.4 ? "#B7791F" : "var(--attention)" }} /></div>
              </div>
            ))}
          </div>
          {Boolean(f.coaching_tip) && <div className="fd-card"><p className="fd-mono">Coach&apos;s tip</p><p>{String(f.coaching_tip)}</p></div>}
        </>
      ) : (
        <p className="fd-muted">{result?.notScored ? "The call was too short to score. Try a longer call." : "Scoring did not finish yet."}</p>
      )}
      <div className="fd-row">
        {convId && <a className="fd-btn" href={report} >Full report</a>}
        {convId && <a className="fd-btn fd-btn-ghost" href={`/lesson/${convId}?receptionist=${encodeURIComponent(RECEPTIONIST)}`} >Training lesson</a>}
        <button className="fd-btn fd-btn-ghost" onClick={onAgain}>Call again</button>
      </div>
    </div>
  );
}

const CSS = `
.fd{--ground:#F5F5F2;--surface:#FFFFFF;--tonal:#EFEFE9;--hairline:#DFDFD9;--hairline-strong:#CACAC2;--botanical:#132A22;--botanical-muted:#B9D2C7;--accent:#184E3B;--accent-tint:#E8F2EE;--attention:#A83E24;--attention-tint:#FAECE8;--ink:#141816;--ink-muted:#525A56;
  position:fixed;inset:0;z-index:100;overflow:auto;background:var(--ground);color:var(--ink);font-family:'Hanken Grotesk',-apple-system,BlinkMacSystemFont,sans-serif;line-height:1.55;-webkit-font-smoothing:antialiased}
.fd *{box-sizing:border-box}
.fd-top{position:sticky;top:0;z-index:5;display:flex;justify-content:space-between;align-items:center;padding:16px 32px;background:rgba(245,245,242,.85);backdrop-filter:blur(8px);border-bottom:1px solid var(--hairline)}
.fd-brand{display:inline-flex;align-items:center;gap:10px;padding:6px 14px;border-radius:999px;background:var(--surface);border:1px solid var(--hairline);font-weight:600;font-size:14px}
.fd-mark{width:24px;height:24px;border-radius:50%;background:var(--botanical);color:var(--ground);display:grid;place-items:center;font-size:12px;font-weight:700}
.fd-nav{display:flex;gap:22px;font-size:14px}.fd-nav a{color:var(--ink-muted);text-decoration:none}.fd-nav a:hover{color:var(--ink)}
.fd-grid{display:grid;grid-template-columns:1.05fr auto 1fr;min-height:calc(100vh - 65px)}
.fd-pane{padding:48px 44px;display:flex;flex-direction:column;gap:22px}
.fd-dark{background:var(--botanical);color:var(--ground)}
.fd-dark h1{font-size:34px;font-weight:700;letter-spacing:-.025em;line-height:1.14;margin:0}
.fd-lead{color:var(--botanical-muted);font-size:16px;margin:0;max-width:46ch}
.fd-badge{align-self:flex-start;padding:7px 14px;border-radius:999px;font-size:13px;font-weight:600;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);color:var(--botanical-muted)}
.fd-steps{list-style:none;padding:0;margin:4px 0;display:grid;gap:10px}
.fd-steps li{display:flex;gap:12px;align-items:center;color:rgba(245,245,242,.55);font-size:15px;transition:color .3s}
.fd-steps li b{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:12px;border:1px solid rgba(255,255,255,.25)}
.fd-steps li.on{color:var(--ground)}.fd-steps li.on b{background:var(--ground);color:var(--botanical)}
.fd-steps li.done{color:var(--botanical-muted)}.fd-steps li.done b{background:var(--accent);border-color:var(--accent)}
.fd-hint{color:var(--ground);font-size:15px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);padding:12px 16px;border-radius:14px;margin:0}
.fd-error{background:var(--attention-tint);color:var(--attention);padding:10px 14px;border-radius:12px;font-size:14px;margin:0}
.fd-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:13px 22px;border-radius:999px;border:1px solid var(--accent);background:var(--accent);color:var(--ground);font:inherit;font-weight:600;font-size:15px;cursor:pointer;text-decoration:none;transition:transform .15s}
.fd-btn:hover{transform:translateY(-1px)}
.fd-btn-light{align-self:flex-start;background:var(--ground);color:var(--botanical);border-color:var(--ground);font-size:16px;padding:15px 26px}
.fd-btn-ghost{background:transparent;color:var(--accent)}
.fd-phone-pane{align-items:center;justify-content:center;background:linear-gradient(180deg,#EFEFE9,#E6E6DF);padding:40px 48px}
.fd-phone{position:relative;width:300px;height:620px;border-radius:48px;background:#0d0f0e;padding:12px;box-shadow:0 30px 80px rgba(19,42,34,.28),inset 0 0 0 2px #2a2d2c}
.fd-phone.ringing{animation:fd-shake 1s infinite}
@keyframes fd-shake{0%,60%,100%{transform:rotate(0)}10%,30%,50%{transform:rotate(-2deg)}20%,40%{transform:rotate(2deg)}}
.fd-notch{position:absolute;top:22px;left:50%;transform:translateX(-50%);width:92px;height:26px;border-radius:20px;background:#000;z-index:3}
.fd-status{position:absolute;top:22px;left:36px;right:36px;display:flex;justify-content:space-between;color:#fff;font-size:12px;font-weight:600;z-index:2}
.fd-screen{height:100%;border-radius:38px;padding:70px 22px 30px;display:flex;flex-direction:column;align-items:center;color:#fff;text-align:center}
.fd-lock{background:radial-gradient(120% 80% at 50% 0%,#2f5e4c,#132A22 60%,#0b1a15)}
.fd-lock-date{margin:10px 0 0;font-size:15px;opacity:.85}.fd-lock-time{margin:0;font-size:76px;font-weight:600;letter-spacing:-.03em;line-height:1}
.fd-widget{margin-top:auto;width:100%;background:rgba(255,255,255,.12);backdrop-filter:blur(10px);border-radius:20px;padding:14px;font-size:13px;text-align:left}.fd-widget p{margin:0}
.fd-widget-title{font-weight:600}
.fd-incoming,.fd-incall,.fd-ended{background:linear-gradient(180deg,#3b4a44,#141816)}
.fd-call-label{margin:0;font-size:14px;opacity:.8;letter-spacing:.02em;font-family:'JetBrains Mono',monospace}
.fd-avatar{margin:26px 0 14px;width:96px;height:96px;border-radius:50%;background:#6b7570;display:grid;place-items:center;font-size:40px;font-weight:600;transition:box-shadow .2s}
.fd-avatar.speaking{box-shadow:0 0 0 8px rgba(185,210,199,.25),0 0 0 16px rgba(185,210,199,.12)}
.fd-caller{margin:0;font-size:26px;font-weight:600;letter-spacing:-.01em}.fd-sub{margin:4px 0 0;font-size:14px;opacity:.7}
.fd-actions{margin-top:auto;display:flex;justify-content:space-between;width:100%;padding:0 18px}
.fd-actions-labels{display:flex;justify-content:space-between;width:100%;padding:8px 22px 0;font-size:13px;opacity:.85}
.fd-round{width:68px;height:68px;border-radius:50%;border:0;color:#fff;font-size:28px;cursor:pointer;display:grid;place-items:center}
.fd-decline{background:#E5484D}.fd-answer{background:#30A46C;animation:fd-pulse 1.2s infinite}
@keyframes fd-pulse{0%{box-shadow:0 0 0 0 rgba(48,164,108,.6)}100%{box-shadow:0 0 0 18px rgba(48,164,108,0)}}
.fd-end{margin-top:auto}
.fd-wave{display:flex;gap:4px;align-items:center;height:40px;margin:22px 0}
.fd-wave i{width:4px;height:6px;border-radius:4px;background:rgba(255,255,255,.35);transition:height .08s linear}
.fd-wave i.on{background:var(--botanical-muted);animation:fd-bar .6s ease-in-out infinite alternate}
@keyframes fd-bar{from{height:6px}to{height:34px}}
.fd-keys{display:grid;grid-template-columns:repeat(3,1fr);gap:16px 18px;font-size:11px;opacity:.8}
.fd-keys span{display:flex;flex-direction:column;align-items:center;gap:6px}.fd-keys i{width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.14)}
.fd-homebar{position:absolute;bottom:20px;left:50%;transform:translateX(-50%);width:110px;height:5px;border-radius:5px;background:rgba(255,255,255,.7)}
.fd-light{background:var(--surface);border-left:1px solid var(--hairline)}
.fd-light h2,.fd-scored h2{margin:0;font-size:24px;letter-spacing:-.02em}
.fd-eyebrow,.fd-mono{font-family:'JetBrains Mono',monospace;font-size:11.5px;text-transform:uppercase;letter-spacing:.08em;color:var(--ink-muted);margin:0}
.fd-muted{color:var(--ink-muted);font-size:14px}
.fd-transcript{flex:1;min-height:240px;max-height:46vh;overflow-y:auto;display:flex;flex-direction:column;gap:10px;padding-right:4px}
.fd-bubble{max-width:88%;padding:10px 14px;border-radius:16px;font-size:14.5px;background:var(--tonal);border:1px solid var(--hairline)}
.fd-bubble span{display:block;font-family:'JetBrains Mono',monospace;font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--ink-muted);margin-bottom:2px}
.fd-bubble.agent{background:var(--accent-tint);border-color:#cfe3da}
.fd-bubble.user{align-self:flex-end}
.fd-card{border:1px solid var(--hairline);border-radius:18px;padding:14px 16px;background:var(--ground);display:grid;gap:4px}.fd-card p{margin:0}
.fd-bar{height:8px;border-radius:8px;background:var(--tonal);overflow:hidden;margin-top:6px}.fd-bar i{display:block;height:100%;border-radius:8px}
.fd-indeterminate{width:40%;background:var(--accent);animation:fd-ind 1.2s infinite ease-in-out}
@keyframes fd-ind{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
.fd-scored{display:grid;gap:18px}
.fd-score{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}.fd-score span{font-size:72px;font-weight:700;letter-spacing:-.04em;line-height:1}
.fd-score span.good{color:var(--accent)}.fd-score span.mid{color:#B7791F}.fd-score span.bad{color:var(--attention)}
.fd-score small{font-size:20px;color:var(--ink-muted)}.fd-score p{flex-basis:100%;margin:4px 0 0;font-weight:600}
.fd-skills{display:grid;gap:10px}.fd-skills p{display:flex;justify-content:space-between;margin:0;font-size:14px}
.fd-row{display:flex;gap:10px;flex-wrap:wrap}
@media (max-width:1100px){.fd-grid{grid-template-columns:1fr}.fd-phone-pane{order:-1}}
`;
