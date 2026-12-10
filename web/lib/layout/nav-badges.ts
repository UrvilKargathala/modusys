"use client";

import { useMemo } from "react";
import { useCurrentUser } from "@/lib/auth/session";
import { useTasks, visibleTasks } from "@/lib/store/tasks-store";
import { useQuotes } from "@/lib/store/quotes-store";
import { usePurchaseOrders } from "@/lib/store/purchase-orders-store";

export type NavAttention = { overdueTasks: number; draftQuotes: number; pendingPos: number };

export function useNavAttention(): NavAttention {
  const user = useCurrentUser();
  const tasks = useTasks();
  const quotes = useQuotes();
  const orders = usePurchaseOrders();
  return useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const role = user.role === "no-role" ? "staff" : user.role;
    const overdueTasks = user.id
      ? visibleTasks(tasks, user.id, role, role === "super-admin" || role === "admin" ? "all" : "mine").filter((t) => !t.completed && t.dueDate && t.dueDate.slice(0, 10) < today).length
      : 0;
    const draftQuotes = quotes.filter((q) => q.status === "draft").length;
    const pendingPos = orders.filter((o) => !o.material.proforma && o.status === "pending").length;
    return { overdueTasks, draftQuotes, pendingPos };
  }, [user.id, user.role, tasks, quotes, orders]);
}

export function badgeFor(href: string, a: NavAttention): number {
  if (href === "/crm") return a.overdueTasks;
  if (href === "/quotes/draft") return a.draftQuotes;
  if (href === "/purchase-orders") return a.pendingPos;
  return 0;
}
