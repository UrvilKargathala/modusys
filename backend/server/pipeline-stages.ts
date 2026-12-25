import "server-only";
import { prisma } from "./prisma";
import { pipelineStages } from "@shared/constants/pipelineStages";

export async function findActiveStage(key: string): Promise<{ key: string; label: string } | null> {
  const builtIn = pipelineStages.find((s) => s.key === key);
  if (builtIn) return { key: builtIn.key, label: builtIn.label };
  return prisma.customPipelineStage.findFirst({ where: { key, retired: false }, select: { key: true, label: true } });
}
