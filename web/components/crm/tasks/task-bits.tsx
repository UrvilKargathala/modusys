import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { getPriority, type TaskPriority } from "@shared/constants/priority";

export function PriorityTag({ priority }: { priority: TaskPriority }) {
  if (priority !== "high" && priority !== "urgent") return null;
  return (
    <span
      className={cn(
        "inline-block shrink-0 rounded-md px-1.5 py-0.5 align-middle text-xs font-body font-medium text-grey-800",
        priority === "urgent" ? "bg-error/20" : "bg-warning/30"
      )}
    >
      {getPriority(priority).label}
    </span>
  );
}

export function PersonName({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-1.5 text-sm font-body text-grey-700", className)}>
      <Avatar className="h-5 w-5">
        <AvatarFallback className="bg-primary-transparent text-[11px] text-primary">{name[0]}</AvatarFallback>
      </Avatar>
      <span className="min-w-0 truncate">{name}</span>
    </span>
  );
}
