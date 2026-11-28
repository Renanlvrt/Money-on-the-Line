// Receptionist skill knowledge graph.
// Pattern reused from an earlier private project: data first (knowledge/graph.json), then a generated
// human-readable markdown view (knowledge/receptionists/<id>.md), append-only dated evidence,
// re-read fresh on every use. No graph DB for the MVP.
//
// Nodes: practice, receptionist, skill, call, evidence.
// Edges: WORKS_AT (receptionist->practice), HAS_SKILL {mastery, trend} (receptionist->skill),
//        SCORED {score} (call->skill), ABOUT (call->receptionist), SUPPORTS (evidence->call|skill),
//        NEXT_FOCUS (skill->receptionist).

import { promises as fs } from "node:fs";
import path from "node:path";
import { RUBRIC, type SkillId } from "./rubric";

export type NodeType = "practice" | "receptionist" | "skill" | "call" | "evidence";
export type EdgeType = "WORKS_AT" | "HAS_SKILL" | "SCORED" | "ABOUT" | "SUPPORTS" | "NEXT_FOCUS";

export interface GraphNode {
  id: string;
  type: NodeType;
  label: string;
  data?: Record<string, unknown>;
  createdAt: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  type: EdgeType;
  data?: Record<string, unknown>;
}

export interface Graph {
  version: 1;
  updatedAt: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export type CallKind = "mystery" | "drill" | "retest";

export interface CallRecord {
  conversationId: string;
  receptionistId: string;
  kind: CallKind;
  at: string; // ISO
  total: number;
  bySkill: Partial<Record<SkillId, number>>; // raw points per rubric item
  evidence?: { skill?: SkillId; quote: string; polarity: "good" | "bad" }[];
  summary?: string;
}

const ROOT = process.cwd();
const GRAPH_PATH = path.join(ROOT, "knowledge", "graph.json");
const MD_DIR = path.join(ROOT, "knowledge", "receptionists");
/** Weight of the newest call in the mastery moving average. */
export const MASTERY_ALPHA = 0.5;

export async function loadGraph(): Promise<Graph> {
  const raw = await fs.readFile(GRAPH_PATH, "utf-8"); // always fresh, never cached
  return JSON.parse(raw) as Graph;
}

export async function saveGraph(g: Graph): Promise<void> {
  g.updatedAt = new Date().toISOString();
  const tmp = `${GRAPH_PATH}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(g, null, 2), "utf-8");
  await fs.rename(tmp, GRAPH_PATH); // atomic replace
}

export const skillNodeId = (s: SkillId) => `skill:${s}`;
const maxOf = (s: SkillId) => RUBRIC.find((r) => r.id === s)?.max ?? 10;

/** Mastery in 0..100 per skill for one receptionist (from HAS_SKILL edges). */
export function masteryOf(g: Graph, receptionistId: string): Record<SkillId, number> {
  const out = {} as Record<SkillId, number>;
  for (const r of RUBRIC) {
    const e = g.edges.find((x) => x.type === "HAS_SKILL" && x.from === receptionistId && x.to === skillNodeId(r.id));
    out[r.id] = Number(e?.data?.mastery ?? 0);
  }
  return out;
}

/** Pure: add a scored call, update mastery (EMA), append evidence, recompute NEXT_FOCUS. */
export function addCall(g: Graph, call: CallRecord): Graph {
  const callId = `call:${call.conversationId}`;
  if (g.nodes.some((n) => n.id === callId)) return g; // idempotent: polling may deliver twice
  g.nodes.push({
    id: callId,
    type: "call",
    label: `${call.kind} ${call.at.slice(0, 10)} (${call.total}/100)`,
    data: { kind: call.kind, total: call.total, summary: call.summary, at: call.at },
    createdAt: call.at,
  });
  g.edges.push({ from: callId, to: call.receptionistId, type: "ABOUT" });

  for (const [skill, pts] of Object.entries(call.bySkill) as [SkillId, number][]) {
    const pct = Math.round((100 * pts) / maxOf(skill));
    g.edges.push({ from: callId, to: skillNodeId(skill), type: "SCORED", data: { score: pct, points: pts } });
    updateMastery(g, call.receptionistId, skill, pct);
  }

  (call.evidence ?? []).forEach((ev, i) => {
    const evId = `evidence:${call.conversationId}:${i}`;
    g.nodes.push({ id: evId, type: "evidence", label: ev.quote.slice(0, 80), data: { ...ev }, createdAt: call.at });
    g.edges.push({ from: evId, to: callId, type: "SUPPORTS" });
    if (ev.skill) g.edges.push({ from: evId, to: skillNodeId(ev.skill), type: "SUPPORTS", data: { polarity: ev.polarity } });
  });

  recomputeFocus(g, call.receptionistId);
  return g;
}

export function updateMastery(g: Graph, receptionistId: string, skill: SkillId, pct: number): void {
  let e = g.edges.find((x) => x.type === "HAS_SKILL" && x.from === receptionistId && x.to === skillNodeId(skill));
  if (!e) {
    e = { from: receptionistId, to: skillNodeId(skill), type: "HAS_SKILL", data: { mastery: pct, trend: 0, n: 0 } };
    g.edges.push(e);
  }
  const prev = Number(e.data?.mastery ?? pct);
  const n = Number(e.data?.n ?? 0);
  const next = n === 0 ? pct : Math.round(MASTERY_ALPHA * pct + (1 - MASTERY_ALPHA) * prev);
  e.data = { mastery: next, trend: next - prev, n: n + 1 };
}

export function weakestSkills(g: Graph, receptionistId: string, k = 2): SkillId[] {
  const m = masteryOf(g, receptionistId);
  return (Object.keys(m) as SkillId[]).sort((a, b) => m[a] - m[b]).slice(0, k);
}

function recomputeFocus(g: Graph, receptionistId: string): void {
  g.edges = g.edges.filter((e) => !(e.type === "NEXT_FOCUS" && e.to === receptionistId));
  const [weakest] = weakestSkills(g, receptionistId, 1);
  if (weakest) g.edges.push({ from: skillNodeId(weakest), to: receptionistId, type: "NEXT_FOCUS" });
}

/** Calls for one receptionist, oldest first. */
export function callsFor(g: Graph, receptionistId: string): GraphNode[] {
  const ids = new Set(g.edges.filter((e) => e.type === "ABOUT" && e.to === receptionistId).map((e) => e.from));
  return g.nodes.filter((n) => ids.has(n.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Compact context passed to agents as dynamic variables (focus + weak skills). */
export function contextFor(g: Graph, receptionistId: string): { focus: string; weak_skills: string; last_score: string } {
  const weak = weakestSkills(g, receptionistId, 2);
  const label = (s: SkillId) => RUBRIC.find((r) => r.id === s)?.label ?? s;
  const calls = callsFor(g, receptionistId);
  const last = calls.at(-1);
  return {
    focus: weak[0] ? label(weak[0]).toLowerCase() : "asking for the booking",
    weak_skills: weak.map(label).join(", ") || "none yet",
    last_score: last ? String(last.data?.total ?? "") : "none",
  };
}

/** Human-readable view, regenerated from graph.json (like write_skills_knowledge in placement). */
export function toMarkdown(g: Graph, receptionistId: string): string {
  const r = g.nodes.find((n) => n.id === receptionistId);
  const m = masteryOf(g, receptionistId);
  const lines = [`# ${r?.label ?? receptionistId} - skill graph`, "", `_Generated from knowledge/graph.json. Do not edit by hand._`, ""];
  lines.push("## Mastery", "");
  for (const item of RUBRIC) lines.push(`- **${item.label}**: ${m[item.id]}/100`);
  lines.push("", `**Next mystery-call focus:** ${contextFor(g, receptionistId).focus}`, "", "## Calls", "");
  for (const c of callsFor(g, receptionistId)) {
    lines.push(`### ${c.label}`);
    if (c.data?.summary) lines.push(String(c.data.summary));
    const ev = g.edges.filter((e) => e.type === "SUPPORTS" && e.to === c.id).map((e) => g.nodes.find((n) => n.id === e.from));
    for (const n of ev) if (n) lines.push(`- (${String(n.data?.polarity)}) "${String(n.data?.quote)}" _(added ${n.createdAt.slice(0, 10)})_`);
    lines.push("");
  }
  return lines.join("\n");
}

export async function writeMarkdown(g: Graph, receptionistId: string): Promise<void> {
  await fs.mkdir(MD_DIR, { recursive: true });
  const file = path.join(MD_DIR, `${receptionistId.replace(/[^a-z0-9-]/gi, "_")}.md`);
  await fs.writeFile(file, toMarkdown(g, receptionistId), "utf-8");
}

/** Load, add, save, regenerate markdown. */
export async function recordCall(call: CallRecord): Promise<Graph> {
  const g = addCall(await loadGraph(), call);
  await saveGraph(g);
  await writeMarkdown(g, call.receptionistId);
  return g;
}
