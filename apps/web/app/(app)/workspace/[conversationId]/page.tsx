import type { Metadata } from "next";
import { Suspense } from "react";

import { WorkspaceSkeleton } from "@/components/workspace/workspace-skeleton";
import { WorkspaceView } from "@/components/workspace/workspace-view";

export const metadata: Metadata = { title: "Workspace" };

type Params = PageProps<"/workspace/[conversationId]">["params"];

export default function ConversationPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <Conversation params={params} />
    </Suspense>
  );
}

async function Conversation({ params }: { params: Params }) {
  const { conversationId } = await params;
  return <WorkspaceView conversationId={conversationId} />;
}
