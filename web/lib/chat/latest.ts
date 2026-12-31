import type { TeamItem } from "@/lib/chat/team-chat";
import { previewLine } from "@shared/team-chat";

const SAME_SEND_MS = 50;

export type LatestRow = { id: string; by: string | null; at: string; text: string; files: number; customerId: string | null; customerName: string };

const fileCount = (item: TeamItem) => (item.type === "message" ? (item.imageUrls?.length ?? 0) + (item.pdfUrl ? 1 : 0) : item.files.length);

export function latestRows(items: TeamItem[], limit: number): LatestRow[] {
  const rows: (LatestRow & { sent: number; message: boolean; written: boolean })[] = [];
  for (const item of items) {
    const message = item.type === "message";
    const by = message ? item.senderId : item.createdById;
    const sent = Date.parse(item.createdAt);
    const written = message && !!item.text;
    const text = message ? previewLine(item.kind, item.text || item.pdfName || null) : previewLine(item.type, item.type === "task" ? item.title : item.work);
    const before = rows.at(-1);
    if (message && before?.message && before.by === by && before.customerId === item.customerId && sent - before.sent < SAME_SEND_MS) {
      before.files += fileCount(item);
      before.sent = sent;
      if (written && !before.written) Object.assign(before, { text, written });
      continue;
    }
    rows.push({ id: item.id, by, at: item.createdAt, text, files: fileCount(item), customerId: item.customerId, customerName: item.customerName, sent, message, written });
  }
  return rows.slice(-limit).reverse().map(({ id, by, at, text, files, customerId, customerName }) => ({ id, by, at, text, files, customerId, customerName }));
}

export function newRows(items: TeamItem[], userId: string, lastReadAt: string | null, limit: number): LatestRow[] {
  const seen = lastReadAt ? Date.parse(lastReadAt) : 0;
  const fresh = items.filter((item) => {
    if (item.type !== "message" && !lastReadAt) return false;
    return Date.parse(item.createdAt) > seen && (item.type === "message" ? item.senderId : item.createdById) !== userId;
  });
  return latestRows(fresh, limit);
}
