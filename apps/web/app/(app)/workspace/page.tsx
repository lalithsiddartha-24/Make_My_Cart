import type { Metadata } from "next";
import { Suspense } from "react";

import { WorkspaceSkeleton } from "@/components/workspace/workspace-skeleton";
import { WorkspaceView } from "@/components/workspace/workspace-view";

export const metadata: Metadata = { title: "Workspace" };

// The page owns its Suspense boundary: on client navigations the (app)
// layout's boundary is already mounted and doesn't cover the new page.
export default function WorkspacePage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <WorkspaceView />
    </Suspense>
  );
}
