import { Suspense } from "react";
import Scorecard from "./Scorecard";

async function ScoreContent(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const receptionist = typeof sp.receptionist === "string" ? sp.receptionist : "receptionist:sarah";
  const kind = typeof sp.kind === "string" ? sp.kind : "mystery";
  return <Scorecard id={id} receptionist={receptionist} kind={kind} />;
}

export default function ScorePage(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <ScoreContent {...props} />
    </Suspense>
  );
}
