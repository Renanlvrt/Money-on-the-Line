// Read-only view of the receptionist skill graph for the dashboard / lesson pages.
import { loadGraph, masteryOf, contextFor, callsFor } from "@/lib/graph";
import { RUBRIC } from "@/lib/rubric";


export async function GET(req: Request) {
  const receptionistId = new URL(req.url).searchParams.get("receptionist") ?? "receptionist:sarah";
  const g = await loadGraph();
  const receptionists = g.nodes.filter((n) => n.type === "receptionist").map((n) => ({ id: n.id, label: n.label }));
  const mastery = masteryOf(g, receptionistId);
  return Response.json({
    receptionists,
    receptionistId,
    skills: RUBRIC.map((r) => ({ id: r.id, label: r.label, max: r.max, tip: r.tip, mastery: mastery[r.id] })),
    context: contextFor(g, receptionistId),
    calls: callsFor(g, receptionistId).map((c) => ({ id: c.id.replace(/^call:/, ""), label: c.label, ...c.data, at: c.createdAt })),
  });
}
