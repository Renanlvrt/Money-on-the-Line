"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { SCENARIOS, ENVIRONMENTS, PERSONA_SEEDS, DEMO_CALLER, type EnvironmentId, type CallerChoice } from "@/lib/personas";
import { ROUTES, resolveDevices, setAudioMode, type Route } from "@/lib/client/audio";
import { watchForAnswer, phoneLink, type AnswerWatch } from "@/lib/client/answer";

type Line = { role: "agent" | "user"; text: string };

interface SessionInfo {
  signedUrl: string;
  conversationToken?: string;
  dynamicVariables: Record<string, string | number>;
  firstMessage: string;
  voice?: { key: string; voiceId: string; kind: string };
  plan: { environment: EnvironmentId; scenario: { label: string; treatment: string }; persona: { name: string; age: number; area: string }; focus: string };
}

export default function CallConsoleWrapper() {
  return (
    <ConversationProvider>
      <CallConsole />
    </ConversationProvider>
  );
}

function CallConsole() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [route, setRoute] = useState<Route>("cables");
  const [caller, setCaller] = useState<CallerChoice>(DEMO_CALLER);
  const [shuffling, setShuffling] = useState(false);
  const [receptionistId, setReceptionistId] = useState("receptionist:sarah");
  const [lines, setLines] = useState<Line[]>([]);
  const [info, setInfo] = useState<SessionInfo | null>(null);
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<"idle" | "starting" | "ringing" | "live" | "ending">("idle");
  const [transport, setTransport] = useState<"WebRTC" | "WebSocket fallback" | "">("");
  const [level, setLevel] = useState(0);
  const watchRef = useRef<AnswerWatch | null>(null);
  const connectPhoneRef = useRef<(() => Promise<void>) | null>(null);
  const agentSpokeRef = useRef(false);
  const idRef = useRef<string>("");
  const endedRef = useRef(false);
  const connectingRef = useRef(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- restore saved number after hydration
    setPhone(localStorage.getItem("motl_phone") ?? "");
    fetch("/api/voices").then((r) => r.json()).then((v) => {
      if (v.demoNumber && !localStorage.getItem("motl_phone")) setPhone(v.demoNumber);
    }).catch(() => {});
  }, []);

  const conversation = useConversation({
    onConnect: () => setPhase("live"),
    onMessage: (m) => {
      if ((m as { role?: string }).role === "agent") agentSpokeRef.current = true;
      setLines((ls) => [...ls, { role: (m as { role?: string; source?: string }).role === "agent" || (m as { source?: string }).source === "ai" ? "agent" : "user", text: m.message }]);
    },
    onDisconnect: () => { if (!connectingRef.current) void finish(); },
    onError: (msg) => { if (!connectingRef.current) setError(String(msg)); },
  });

  async function randomise() {
    setShuffling(true);
    try {
      const r = await fetch(`/api/caller/random?not=${encodeURIComponent(caller.personaName)}`);
      setCaller((await r.json()) as CallerChoice);
    } finally {
      setShuffling(false);
    }
  }

  async function finish() {
    if (endedRef.current) return;
    endedRef.current = true;
    setPhase("ending");
    watchRef.current?.stop();
    connectPhoneRef.current = null;
    if (route !== "laptop") await phoneLink("hangup");
    if (ROUTES[route].switchDefaults) await setAudioMode("normal").catch((e) => setError((e as Error).message));
    const id = idRef.current;
    if (id) router.push(`/score/${id}?receptionist=${encodeURIComponent(receptionistId)}`);
    else setPhase("idle");
  }

  async function start() {
    setError("");
    setLines([]);
    setTransport("");
    endedRef.current = false;
    if (route !== "laptop" && !/^\+?\d[\d\s]{7,}$/.test(phone)) return setError("Enter the receptionist's phone number, e.g. +44 7… (receptionist)");
    localStorage.setItem("motl_phone", phone);
    setPhase("starting");
    try {
      // Phone Link establishes a usable PC call with the laptop devices first.
      // After transfer, switch its active audio session to the virtual cables.
      if (ROUTES[route].switchDefaults) await setAudioMode("normal");
      const dev = await resolveDevices(route);
      if (dev.missing.length) throw new Error(`Audio device not found: ${dev.missing.join(", ")}`);
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "mystery", receptionistId, ...caller, phoneMode: route !== "laptop" }),
      });
      const s = (await res.json()) as SessionInfo & { error?: string };
      if (s.error) throw new Error(s.error);
      setInfo(s);
      const phoneMode = route !== "laptop";
      const begin = async () => {
        const options = {
          dynamicVariables: s.dynamicVariables,
          overrides: { agent: { firstMessage: s.firstMessage }, tts: s.voice ? { voiceId: s.voice.voiceId } : undefined },
          inputDeviceId: dev.inputDeviceId,
          outputDeviceId: dev.outputDeviceId,
        };
        // The React hook returns void. Wait for its callbacks, otherwise an async
        // WebRTC failure is mistaken for a successful connection.
        const connect = (type: "webrtc" | "websocket") => new Promise<void>((resolve, reject) => {
          let connected = false;
          connectingRef.current = true;
          conversation.startSession({
            ...options,
            ...(type === "webrtc"
              ? { conversationToken: s.conversationToken!, connectionType: "webrtc" as const }
              : { signedUrl: s.signedUrl, connectionType: "websocket" as const }),
            onConnect: () => {
              connectingRef.current = false;
              if (endedRef.current) {
                conversation.endSession();
                reject(new Error("Call ended while connecting"));
                return;
              }
              connected = true;
              idRef.current = conversation.getId();
              setTransport(type === "webrtc" ? "WebRTC" : "WebSocket fallback");
              setPhase("live");
              if (phoneMode)
                setTimeout(() => {
                  if (!agentSpokeRef.current && !endedRef.current) conversation.sendUserMessage("Hello?");
                }, 4000);
              resolve();
            },
            onError: (message) => {
              if (connected) setError(String(message));
              else reject(new Error(String(message)));
            },
          });
        });
        if (s.conversationToken) {
          try {
            await connect("webrtc");
            return;
          } catch {
            if (endedRef.current) return;
            setError("WebRTC could not connect; trying WebSocket audio.");
          }
        }
        await connect("websocket");
        setError("");
      };
      if (!phoneMode) { await begin(); return; }

      agentSpokeRef.current = false;
      if (route === "cables") {
        connectPhoneRef.current = async () => {
          setError("");
          setPhase("starting");
          try {
            await setAudioMode("call");
            await begin();
            connectPhoneRef.current = null;
          } catch (e) {
            connectingRef.current = false;
            setError((e as Error).message);
            setPhase("ringing");
          }
        };
      }
      window.location.href = `tel:${phone.replace(/\s/g, "")}`;
      if (route !== "cables") {
        phoneLink("dial").then((ok) => {
          if (!ok && !endedRef.current) setError("Press Call and Transfer to PC in Phone Link manually.");
        });
      }
      setPhase("ringing");
      if (route === "cables") return;
      const w = watchForAnswer(dev.inputDeviceId, setLevel, 70000);
      watchRef.current = w;
      const r = await w.promise;
      if (endedRef.current) return;
      if (r === "timeout") throw new Error("No answer within 70 s.");
      if (r === "cancelled") return;
      await begin();
    } catch (e) {
      connectingRef.current = false;
      setError((e as Error).message);
      setPhase("idle");
      if (ROUTES[route].switchDefaults) await setAudioMode("normal").catch(() => {});
    }
  }

  function hangUp() {
    watchRef.current?.stop();
    try {
      if (!idRef.current) idRef.current = conversation.getId();
      conversation.endSession();
    } catch {
      /* session not started yet */
    }
    finish();
  }

  function connectPhone() {
    void connectPhoneRef.current?.();
  }

  const live = phase === "live" || phase === "starting" || phase === "ringing";

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <section className="card space-y-5">
        <div>
          <p className="text-sm text-money">Authorised mystery-patient call</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Test your front desk.</h1>
          <p className="mt-2 text-muted">A new caller, voice, background and objection every time. Staff know test calls happen this term, never which one.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label">Receptionist&apos;s phone number</label>
            <input className="input font-mono text-lg" placeholder="+44 7… (receptionist)" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={live} />
          </div>
          <div>
            <label className="label">Receptionist</label>
            <select className="input" value={receptionistId} onChange={(e) => setReceptionistId(e.target.value)} disabled={live}>
              <option value="receptionist:sarah">Sarah (front desk)</option>
              <option value="receptionist:jo">Jo (new hire)</option>
            </select>
          </div>
          <div className="sm:col-span-2 rounded-2xl border border-money/30 bg-money/5 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="label">{caller.personaName === DEMO_CALLER.personaName && caller.voiceKey === DEMO_CALLER.voiceKey ? "Demo caller" : "Random caller"}</p>
                {(() => {
                  const p = PERSONA_SEEDS.find((x) => x.name === caller.personaName);
                  return (
                    <>
                      <p className="text-lg font-semibold">{p ? `${p.name}, ${p.age}, ${p.area}` : caller.personaName}</p>
                      <p className="text-sm text-muted">{p?.situation}</p>
                    </>
                  );
                })()}
              </div>
              <div className="flex shrink-0 flex-col gap-2">
                <button className="btn-ghost px-3 py-2 text-sm" onClick={randomise} disabled={live || shuffling}>🎲 {shuffling ? "…" : "Randomise"}</button>
                {caller !== DEMO_CALLER && (
                  <button className="text-xs text-muted hover:text-foreground disabled:opacity-40" onClick={() => setCaller(DEMO_CALLER)} disabled={live}>Back to demo caller</button>
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-white/5 px-3 py-1">🎙️ {caller.voiceKey.replace(/^designed_|^remix_|^lib_/, "").replace(/_/g, " ") || "random voice"}{caller.voiceKey.startsWith("clone") ? " (your cloned voice)" : caller.voiceKey.startsWith("remix") ? " (remixed clone)" : caller.voiceKey.startsWith("lib_") ? " (real voice)" : " (designed)"}</span>
              <span className="rounded-full bg-white/5 px-3 py-1">💬 {SCENARIOS.find((x) => x.id === caller.scenarioId)?.label}</span>
              <span className="rounded-full bg-white/5 px-3 py-1">🔊 {ENVIRONMENTS[caller.environment].label}</span>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="label">Phone line</label>
            <select className="input" value={route} onChange={(e) => setRoute(e.target.value as Route)} disabled={live}>
              {(Object.keys(ROUTES) as Route[]).map((r) => <option key={r} value={r}>{ROUTES[r].label}</option>)}
            </select>
            <p className="mt-1 text-xs text-muted">{ROUTES[route].hint}</p>
          </div>
        </div>

        {error && <p className="rounded-xl border border-bad/40 bg-bad/10 p-3 text-sm text-bad">{error}</p>}

        {route === "cables" && phase === "ringing" && (
          <div className="rounded-2xl border border-money/40 bg-money/5 p-4 text-sm">
            <p>Press <strong>Call</strong> in Phone Link, answer, then select <strong>Transfer to PC</strong>. Once the laptop can hear the receptionist, connect the AI.</p>
            <button className="btn-money mt-3 w-full" onClick={connectPhone}>PC call is working — connect AI</button>
          </div>
        )}

        {!live ? (
          <button className="btn-money w-full text-lg" onClick={start} disabled={phase === "ending"}>
            {phase === "ending" ? "Scoring the call…" : "📞  Call the receptionist"}
          </button>
        ) : (
          <button className="btn-bad w-full text-lg" onClick={hangUp}>End AI &amp; score</button>
        )}
      </section>

      <section className="card flex min-h-[520px] flex-col">
        <div className="flex items-center gap-4">
          <div className="relative grid h-14 w-14 place-items-center rounded-full bg-money/15 text-2xl">
            {live && <span className="ring-pulse absolute inset-0 rounded-full bg-money/40" />}
            <span className="relative">{conversation.isSpeaking ? "🗣️" : "📱"}</span>
          </div>
          <div>
            <p className="font-semibold">{info ? `${info.plan.persona.name}, ${info.plan.persona.age}, ${info.plan.persona.area}` : "Mystery patient"}</p>
            <p className="text-sm text-muted">
              {info ? `${info.plan.scenario.label} · ${ENVIRONMENTS[info.plan.environment].label} · focus: ${info.plan.focus}` : "Waiting to call"}
            </p>
            {transport && <p className="text-xs text-muted">Audio transport: {transport}</p>}
          </div>
          <span className={`ml-auto rounded-full px-3 py-1 text-xs ${live ? "bg-money/15 text-money" : "bg-white/5 text-muted"}`}>
            {phase === "starting" ? "connecting…" : phase === "ringing" ? "ringing… waiting for answer" : phase === "live" ? (conversation.isSpeaking ? "caller speaking" : "listening") : phase === "ending" ? "scoring" : "idle"}
          </span>
        </div>

        <div className="mt-5 flex-1 space-y-3 overflow-y-auto pr-1">
          {phase === "ringing" && (
            <div className="rounded-2xl border border-line p-4">
              <p className="text-sm">📞 Ringing from your mobile… transfer the call to PC, then connect the AI.</p>
              <div className="mt-3 h-2 rounded-full bg-white/5"><div className="h-2 rounded-full bg-money transition-all" style={{ width: `${Math.round(level * 100)}%` }} /></div>
              <p className="mt-1 text-[10px] uppercase tracking-wider text-muted">line audio</p>
            </div>
          )}
          {lines.length === 0 && <p className="text-sm text-muted">The live transcript appears here. In phone mode the caller stays silent until the receptionist answers.</p>}
          {lines.map((l, i) => (
            <div key={i} className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${l.role === "agent" ? "bg-money/10 text-foreground" : "ml-auto bg-white/5"}`}>
              <p className="mb-0.5 text-[10px] uppercase tracking-wider text-muted">{l.role === "agent" ? "Mystery patient (AI)" : "Receptionist"}</p>
              {l.text}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
