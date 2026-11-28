import { Suspense } from "react";
import Drill from "./Drill";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function Content(props: Props) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const receptionist = typeof sp.receptionist === "string" ? sp.receptionist : "receptionist:sarah";
  return <Drill fromCall={id} receptionist={receptionist} />;
}

export default function DrillPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Content {...props} />
    </Suspense>
  );
}
