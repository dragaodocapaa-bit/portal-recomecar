import { Skeleton } from "@/components/ui";
export default function Loading() {
  return <div className="space-y-5"><Skeleton className="h-28" /><div className="grid gap-4 md:grid-cols-3"><Skeleton className="h-72 md:col-span-2" /><Skeleton className="h-72" /></div><Skeleton className="h-40" /></div>;
}
