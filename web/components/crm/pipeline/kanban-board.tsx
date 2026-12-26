"use client";

import { useMemo, useState } from "react";
import { DndContext, DragOverlay, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { useBoardSensors } from "@/components/shared/use-board-sensors";
import { AlertCircle } from "lucide-react";
import { KanbanColumn } from "@/components/crm/pipeline/kanban-column";
import { CustomerCard } from "@/components/crm/pipeline/customer-card";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { columnGroups } from "@shared/constants/pipelineGroups";
import { findStage, isRetiredStage, retiredStagesInUse, ticketStages, type PipelineStage, type PipelineStageKey } from "@shared/constants/pipelineStages";
import { useCustomPipelineStages } from "@/lib/store/custom-pipeline-stages-store";
import type { Customer } from "@shared/models/customer";

export function KanbanBoard({
  customers,
  onMove,
  stageFilter,
}: {
  customers: Customer[];
  onMove: (customerId: string, nextStage: PipelineStageKey) => Promise<void>;
  stageFilter: PipelineStageKey | "all";
}) {
  const sensors = useBoardSensors();
  const [error, setError] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<{
    customerId: string;
    customerName: string;
    nextStage: PipelineStageKey;
    nextStageLabel: string;
  } | null>(null);
  const [activeCustomer, setActiveCustomer] = useState<Customer | null>(null);

  const customersByStage = useMemo(() => {
    const map: Record<string, Customer[]> = {};
    for (const customer of customers) {
      (map[customer.stage] ??= []).push(customer);
    }
    return map;
  }, [customers]);

  const customStages = useCustomPipelineStages();
  const customGroup = useMemo<PipelineStage[]>(
    () =>
      customStages
        .filter((s) => !s.retired)
        .map((s) => ({ key: s.key as PipelineStageKey, label: s.label, color: s.color as PipelineStage["color"] })),
    [customStages]
  );

  const filteredStage =
    stageFilter !== "all"
      ? ticketStages.find((s) => s.key === stageFilter)
        ?? customGroup.find((s) => s.key === stageFilter)
      : null;

  const retired = retiredStagesInUse(customers);
  const visibleGroups = filteredStage
    ? []
    : [
        ...columnGroups,
        ...(customGroup.length > 0 ? [{ key: "custom", stages: customGroup }] : []),
        ...(retired.length > 0 ? [{ key: "retired", stages: retired }] : []),
      ];

  const handleDragStart = (event: DragStartEvent) => {
    const customer = customers.find((c) => c.id === String(event.active.id));
    setActiveCustomer(customer ?? null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveCustomer(null);
    const { active, over } = event;
    if (!over) return;

    const customerId = String(active.id);
    const nextStage = String(over.id) as PipelineStageKey;
    const customer = customers.find((c) => c.id === customerId);
    if (!customer || customer.stage === nextStage || isRetiredStage(nextStage)) return;

    setPendingMove({
      customerId,
      customerName: customer.name,
      nextStage,
      nextStageLabel: (findStage(nextStage) ?? customGroup.find((s) => s.key === nextStage))?.label ?? nextStage,
    });
  };

  const confirmMove = async () => {
    if (!pendingMove) return;
    const { customerId, nextStage } = pendingMove;
    setPendingMove(null);

    try {
      await onMove(customerId, nextStage);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to move customer.");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <div className="flex justify-end">
          <span className="flex items-center gap-1.5 rounded-md bg-error-transparent px-2.5 py-1 text-xs font-body text-error">
            <AlertCircle className="h-3.5 w-3.5" />
            {error}
          </span>
        </div>
      )}

      <DndContext id="pipeline-kanban" sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="flex gap-3 overflow-x-auto overscroll-x-contain scrollbar-thin pb-2">
          {filteredStage && (
            <KanbanColumn
              stage={filteredStage}
              customers={customersByStage[filteredStage.key] ?? []}
              muted={filteredStage.key === "cancel-order"}
            />
          )}
          {visibleGroups.flatMap((group) =>
            group.stages.map((stage) => (
              <KanbanColumn
                key={stage.key}
                stage={stage}
                customers={customersByStage[stage.key] ?? []}
                muted={stage.key === "cancel-order"}
              />
            ))
          )}
        </div>

        <DragOverlay>
          {activeCustomer && (
            <CustomerCard
              customer={activeCustomer}
              stageColor={findStage(activeCustomer.stage)?.color ?? "grey"}
              overlay
            />
          )}
        </DragOverlay>
      </DndContext>

      <AlertDialog open={pendingMove !== null} onOpenChange={(open) => !open && setPendingMove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move {pendingMove?.customerName}?</AlertDialogTitle>
            <AlertDialogDescription>
              Add {pendingMove?.customerName} to <strong>{pendingMove?.nextStageLabel}</strong>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmMove}>Yes, move</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
