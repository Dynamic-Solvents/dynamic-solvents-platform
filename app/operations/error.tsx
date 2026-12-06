"use client";

import { WorkspaceRecovery } from "../workspace/WorkspaceRecovery";

export default function OperationsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <WorkspaceRecovery title="Operations are temporarily unavailable" reset={reset} />;
}
