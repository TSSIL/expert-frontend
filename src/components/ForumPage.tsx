import { Suspense } from "react";
import { Forum } from "@/components/Forum";

export function ForumPage() {
  return (
    <Suspense fallback={<div className="card">Loading EXPRT…</div>}>
      <Forum />
    </Suspense>
  );
}
