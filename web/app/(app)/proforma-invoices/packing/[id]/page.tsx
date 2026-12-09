import { ProformaPackingPage } from "@/components/purchase-orders/proforma-packing-page";

export default async function PackingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ wo?: string }> }) {
  const { id } = await params;
  const { wo } = await searchParams;
  return <ProformaPackingPage id={id} woId={wo} />;
}
