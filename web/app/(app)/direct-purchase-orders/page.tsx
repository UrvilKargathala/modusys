import { redirect } from "next/navigation";

export default function DirectPurchaseOrdersPage() {
  redirect("/purchase-orders?tab=direct");
}
