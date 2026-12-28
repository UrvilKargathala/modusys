import type { ViewerItem } from "@/components/crm/pipeline/customer-panel/media-lightbox";
import type { CustomerMessage } from "@/lib/store/customer-messages-store";
import { fileKindOf } from "@shared/file-types";
import type { TeamItem } from "@/lib/chat/team-chat";

export type ChatFile = ViewerItem & { sizeBytes?: number };

export function filesIn(messages: CustomerMessage[]): ChatFile[] {
  const out: ChatFile[] = [];
  for (const m of messages) {
    const urls = m.imageUrls && m.imageUrls.length > 0 ? m.imageUrls : m.imageUrl ? [m.imageUrl] : [];
    urls.forEach((url, i) => out.push({ id: `${m.id}-${i}`, url, name: m.imageNames?.[i] ?? `Image ${i + 1}`, type: "image" }));
    if (m.kind === "pdf" && m.pdfUrl) {
      const name = m.pdfName ?? "Document.pdf";
      out.push({ id: m.id, url: m.pdfUrl, name, type: fileKindOf(name), sizeBytes: m.pdfSize });
    }
  }
  return out;
}

export const asBubble = (m: Omit<CustomerMessage, "customerId" | "status">, customerId: string | null): CustomerMessage => ({ ...m, customerId: customerId ?? "", status: "sent" });

export const teamFilesIn = (items: TeamItem[]): ChatFile[] =>
  items.flatMap((item) => (item.type === "message" ? [...filesIn([asBubble(item, item.customerId)]), ...item.tasks.flatMap((t) => t.files)] : item.files));
