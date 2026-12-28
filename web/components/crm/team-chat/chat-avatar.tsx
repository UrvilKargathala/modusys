import { Users } from "lucide-react";
import { initialsOf } from "@/components/dashboard/dashboard-bits";
import { cn } from "@/lib/utils";

const TONES = ["bg-primary/25", "bg-orange/25", "bg-success/25", "bg-indigo/25", "bg-pink/20", "bg-warning/35", "bg-purple/20", "bg-cyan/25"];

const circle = "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-heading font-semibold";

export function ChatAvatar({ name, className }: { name: string; className?: string }) {
  const tone = TONES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % TONES.length];
  return <span aria-hidden className={cn(circle, "text-grey-900", tone, className)}>{initialsOf(name)}</span>;
}

export const TeamAvatar = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn(circle, "h-10 w-10 bg-primary text-white", className)}>
    <Users className="h-4 w-4" />
  </span>
);
