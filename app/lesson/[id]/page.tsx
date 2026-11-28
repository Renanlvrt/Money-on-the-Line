import { Suspense } from "react";
import Lesson from "./Lesson";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function Content(props: Props) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const receptionist = typeof sp.receptionist === "string" ? sp.receptionist : "receptionist:sarah";
  return <Lesson id={id} receptionist={receptionist} />;
}

export default function LessonPage(props: Props) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Content {...props} />
    </Suspense>
  );
}
