// Seeds knowledge/graph.json with a FICTIONAL demo practice, receptionist and score history.
// All seeded calls are tagged seeded=true so the demo can tell them apart from real calls.
// Run: npm run seed:graph   (overwrites knowledge/graph.json)

import { promises as fs } from "node:fs";
import path from "node:path";
import { RUBRIC } from "../lib/rubric";
import { addCall, saveGraph, writeMarkdown, skillNodeId, type Graph } from "../lib/graph";

const now = Date.now();
const daysAgo = (d: number) => new Date(now - d * 86400000).toISOString();

async function main() {
  await fs.mkdir(path.join(process.cwd(), "knowledge"), { recursive: true });
  const g: Graph = { version: 1, updatedAt: daysAgo(0), nodes: [], edges: [] };

  g.nodes.push({
    id: "practice:durham-smile-studio",
    type: "practice",
    label: "Durham Smile Studio (fictional demo practice)",
    data: { city: "Durham", plan: "onboarding", monthlyPrivateEnquiries: 60, quietTimes: ["Tue 14:00-15:30", "Thu 10:30-11:30"] },
    createdAt: daysAgo(30),
  });
  g.nodes.push({ id: "receptionist:sarah", type: "receptionist", label: "Sarah (front desk)", data: { startedAt: daysAgo(120) }, createdAt: daysAgo(30) });
  g.nodes.push({ id: "receptionist:jo", type: "receptionist", label: "Jo (front desk, new hire)", data: { startedAt: daysAgo(14) }, createdAt: daysAgo(14) });
  g.edges.push({ from: "receptionist:sarah", to: "practice:durham-smile-studio", type: "WORKS_AT" });
  g.edges.push({ from: "receptionist:jo", to: "practice:durham-smile-studio", type: "WORKS_AT" });
  for (const r of RUBRIC) g.nodes.push({ id: skillNodeId(r.id), type: "skill", label: r.label, data: { max: r.max }, createdAt: daysAgo(30) });

  const hist = [
    { d: 21, who: "receptionist:sarah", kind: "mystery" as const, s: { greeting: 8, warmth: 7, need_discovery: 4, capture_details: 3, value_not_price: 5, objection_handling: 6, booking_close: 8, next_step: 2 } },
    { d: 14, who: "receptionist:sarah", kind: "drill" as const, s: { greeting: 9, warmth: 8, need_discovery: 6, capture_details: 9, value_not_price: 9, objection_handling: 9, booking_close: 12, next_step: 3 } },
    { d: 7, who: "receptionist:sarah", kind: "retest" as const, s: { greeting: 9, warmth: 8, need_discovery: 6, capture_details: 10, value_not_price: 10, objection_handling: 9, booking_close: 10, next_step: 3 } },
    { d: 6, who: "receptionist:jo", kind: "mystery" as const, s: { greeting: 6, warmth: 8, need_discovery: 3, capture_details: 0, value_not_price: 3, objection_handling: 4, booking_close: 4, next_step: 1 } },
  ];
  hist.forEach((h, i) => {
    const total = Object.values(h.s).reduce((a, b) => a + b, 0);
    addCall(g, {
      conversationId: `seed-${i}`,
      receptionistId: h.who,
      kind: h.kind,
      at: daysAgo(h.d),
      total,
      bySkill: h.s,
      summary: `Seeded demo ${h.kind} call (fictional).`,
      evidence: [],
    });
    const node = g.nodes.find((n) => n.id === `call:seed-${i}`);
    if (node) node.data = { ...node.data, seeded: true };
  });

  await saveGraph(g);
  await writeMarkdown(g, "receptionist:sarah");
  await writeMarkdown(g, "receptionist:jo");
  console.log(`Seeded graph: ${g.nodes.length} nodes, ${g.edges.length} edges`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
