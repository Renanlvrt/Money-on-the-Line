"use client";
import { useEffect, useRef, useState } from "react";

const SCRIPT = [
  "Hiya, oh, sorry, is that the dental practice? Yeah, brilliant. Um, I'm just ringing round a few places, really, because I've been thinking about getting my teeth straightened for, honestly, ages now.",
  "So my friend had Invisalign last year and she was saying it was, like, the best thing she ever did. But then she also said it was really expensive, so… yeah. How much is it, roughly? Like a ballpark?",
  "Right. Okay. Three and a half thousand. Wow. Hmm. That's… that's quite a lot, isn't it? Is there, like, a payment plan or something? Because I definitely can't do that all in one go.",
  "Oh, monthly? Okay, that's actually not too bad. How many months would that be over? Twelve? Twenty-four? Sorry, I'm asking loads of questions.",
  "And do I need to come in first, like for a consultation thing? Is that free, or do you charge for that? Because the other place I rang said it was ninety-five pounds just to look at my teeth, which, I mean, come on.",
  "Ha, no, fair enough. Okay. Um, what days are you open? I work most weekdays, so Saturday would be ideal, or maybe late on a Thursday? Wait, actually, no, Thursdays I've got football. Saturday. Saturday's better.",
  "Can I just ask, how long does the whole thing take? Like start to finish? Because I've got a wedding in about a year, my sister's, and I'd really like them done by then. That's the main reason, to be honest.",
  "Oh really? Nine months? Oh, that's fine then. That's actually perfect. Brilliant.",
  "And does it hurt? Sorry, I know that's a silly question. I'm just a bit of a wimp with dentists. Last time I had a filling I was, like, gripping the chair the whole time. Ha. Yeah.",
  "Okay, hmm, let me think. I'll need to check with my partner first, because, you know, it's a big spend. Can I ring you back, maybe tomorrow? What's the best time to catch someone?",
  "Lovely, thank you so much. You've been really helpful, honestly. Sorry, what was your name again? Sarah? Thanks, Sarah. Okay, bye, bye, bye.",
  "Right, now a few different moods. Happy: oh my God, that's amazing news, I'm so pleased for you! Annoyed: no, sorry, that's not what I asked, I said Tuesday, not Thursday. Unsure: erm, I don't know, maybe? I'd have to think about it. Tired: oh, it's been a long day, I'm shattered.",
  "And numbers, the way I'd say them on the phone: oh-seven-seven-hundred, nine-hundred, one-two-three. Two thousand four hundred pounds. Fifteen percent. The twenty-eighth of November. Half past three.",
  "Last bit, just chatting. So yeah, I'm in Durham, I'm a student, I mostly spend my time building stuff on my laptop, drinking way too much coffee, and walking along the river when it's not raining, which, let's be honest, is basically never. Anyway, that's me.",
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
    setStatus("Creating the new clone…");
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
        <div className="rounded-xl border border-money/30 bg-money/5 p-4">
          <p className="label text-money">Script to read (about 3 minutes): say it like you&apos;re really on the phone</p>
          <ol className="mt-2 list-decimal space-y-3 pl-5 text-[15px] leading-relaxed">
            {SCRIPT.map((line) => <li key={line}>{line}</li>)}
          </ol>
          <p className="mt-3 text-xs text-muted">Tips: change words if they feel unnatural, pause between paragraphs, laugh where it&apos;s funny, keep the same distance from the laptop.</p>
        </div>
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
            <div className="grid flex-1 gap-2 sm:grid-cols-2">
              {[["v3_plain", "A · v3 (accent-faithful)"], ["v3_french", "B · v3 + slight French accent"], ["turbo_french", "C · live-call model + French tag"], ["multi_v2", "D · Multilingual v2"]].map(([v, l]) => (
                <div key={v}>
                  <p className="text-[11px] uppercase tracking-wider text-muted">{l}</p>
                  <audio controls preload="none" src={`/api/voicelab?preview=${c.key}&variant=${v}`} className="w-full" />
                </div>
              ))}
            </div>
            {!c.isDemo && <button className="btn-ghost px-3 py-2 text-sm" onClick={() => use(c.key)}>Use for demo</button>}
          </div>
        ))}
      </div>
    </div>
  );
}
