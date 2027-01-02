import { Skeleton } from "@/components/ui/skeleton";

export default function AccountLoading() {
  return (
    <div className="flex w-full flex-col gap-4 lg:gap-5">
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-44 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
