import { stageColorTokens } from "@shared/constants/pipelineStages";
import { serviceStatus } from "@shared/services";

export function ServiceStatusBadge({ status }: { status: string }) {
  const { label, color } = serviceStatus(status);
  const tokens = stageColorTokens[color];
  return (
    <span
      className="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-body font-semibold"
      style={{ backgroundColor: tokens.light, color: tokens.solid }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tokens.solid }} />
      {label}
    </span>
  );
}
