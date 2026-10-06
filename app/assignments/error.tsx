"use client";

import { WorkspaceRecovery } from "../workspace/WorkspaceRecovery";

export default function AssignmentsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <WorkspaceRecovery title="Your assignments are temporarily unavailable" reset={reset} />;
}
