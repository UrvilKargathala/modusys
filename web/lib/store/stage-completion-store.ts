"use client";

import { customersStore, useCustomers } from "@/lib/store/customers-store";

function stagesOf(customerId: string): string[] {
  return customersStore.getSnapshot().find((c) => c.id === customerId)?.completedStages ?? [];
}

export const stageCompletionStore = {
  isDone(customerId: string, stage: string) {
    return stagesOf(customerId).includes(stage);
  },
  toggle(customerId: string, stage: string) {
    const current = stagesOf(customerId);
    const next = current.includes(stage) ? current.filter((s) => s !== stage) : [...current, stage];
    customersStore.updateCustomer(customerId, { completedStages: next });
  },
};

export function useIsStageDone(customerId: string, stage: string): boolean {
  const customers = useCustomers();
  return (customers.find((c) => c.id === customerId)?.completedStages ?? []).includes(stage);
}
