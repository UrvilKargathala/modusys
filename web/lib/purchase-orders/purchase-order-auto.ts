import { quoteNoOf } from "@/lib/quotes/quote-no";
import type { Quote } from "@shared/models/quote";
import { toastStore } from "@/lib/store/toast-store";
import { procurementStore } from "@/lib/store/procurement-store";

export async function createProcurementCopy(quote: Quote): Promise<void> {
  try {
    const { created } = await procurementStore.createOnceForQuote(quote);
    if (created) toastStore.show(`${quoteNoOf(quote)}: its requirement order was made. Open it from Requirement Orders.`, "success");
  } catch {
    toastStore.show(`Couldn't make the requirement order for ${quoteNoOf(quote)}. Try setting the status again.`, "error");
  }
}
