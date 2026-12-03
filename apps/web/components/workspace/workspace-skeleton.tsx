import { Skeleton } from "@/components/ui/skeleton";

/** Fallback while the workspace loads its session and conversation data. */
export function WorkspaceSkeleton() {
  return (
    <div className="grid min-h-0 flex-1 gap-3 p-3 lg:grid-cols-[340px_minmax(0,1fr)_300px]">
      <Skeleton className="rounded-xl" />
      <Skeleton className="hidden rounded-xl lg:block" />
      <Skeleton className="hidden rounded-xl lg:block" />
    </div>
  );
}
