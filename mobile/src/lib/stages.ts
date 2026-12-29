import { isLeadStage, pipelineStages, retiredStages, type PipelineStage, type PipelineStageColor } from '@shared/constants/pipelineStages';
import { colors } from '../theme/tokens';

export type CustomStageRow = { key: string; label: string; color: string; sortOrder: number; retired: boolean };
export type Stage = { key: string; label: string; color: string; bg: string };

const STAGE_COLOURS: Record<PipelineStageColor, { color: string; bg: string }> = {
  grey: { color: colors.grey, bg: colors.greyTint },
  info: { color: colors.info, bg: colors.infoTint },
  purple: { color: colors.purple, bg: colors.purpleTint },
  primary: { color: colors.primary, bg: colors.primaryTint },
  cyan: { color: colors.cyan, bg: colors.cyanTint },
  teal: { color: colors.teal, bg: colors.tealTint },
  brown: { color: colors.brown, bg: colors.brownTint },
  orange: { color: colors.orange, bg: colors.orangeTint },
  indigo: { color: colors.indigo, bg: colors.indigoTint },
  secondary: { color: colors.secondary, bg: colors.secondaryTint },
  pink: { color: colors.pink, bg: colors.pinkTint },
  warning: { color: colors.warningText, bg: colors.warningTint },
  success: { color: colors.success, bg: colors.successTint },
  error: { color: colors.error, bg: colors.errorTint },
};

export function colourOf(name: string): { color: string; bg: string } {
  return STAGE_COLOURS[name as PipelineStageColor] ?? STAGE_COLOURS.grey;
}

export type Stages = { active: Stage[]; tickets: Stage[]; byKey: Map<string, Stage> };

const named = (s: PipelineStage): Stage => ({ key: s.key, label: s.label, ...colourOf(s.color) });

export function buildStages(custom: CustomStageRow[]): Stages {
  const sorted = [...custom].sort((a, b) => a.sortOrder - b.sortOrder);
  const builtIn = pipelineStages.map(named);
  const customs = sorted.map((s) => ({ stage: { key: s.key, label: s.label, ...colourOf(s.color) }, retired: s.retired }));
  const active = [...builtIn, ...customs.filter((c) => !c.retired).map((c) => c.stage)];
  const byKey = new Map<string, Stage>([...builtIn, ...retiredStages.map(named), ...customs.map((c) => c.stage)].map((s) => [s.key, s]));
  return { active, tickets: active.filter((s) => !isLeadStage(s.key)), byKey };
}

export function ticketColumns({ tickets, byKey }: Stages, keysInUse: string[]): Stage[] {
  const left = keysInUse.filter((k) => !isLeadStage(k) && !tickets.some((s) => s.key === k));
  const known = [...byKey.keys()].filter((k) => left.includes(k));
  const unknown = left.filter((k) => !byKey.has(k));
  return [...tickets, ...[...known, ...unknown].map((k) => stageOrFallback(byKey, k))];
}

export function stageOrFallback(byKey: Map<string, Stage>, key: string): Stage {
  return byKey.get(key) ?? { key, label: key.replace(/^custom-/, '').replace(/-/g, ' '), ...STAGE_COLOURS.grey };
}
