import { VendorsTable } from "@/components/purchase-orders/vendors-table";

export default function DealersPage() {
  return (
    <div className="-mx-3 flex flex-col gap-6 lg:-mx-5">
      <div className="pl-4">
        <h1 className="font-heading text-2xl font-semibold text-grey-900">Dealer Master</h1>
        <p className="text-sm font-body text-grey-500">Dealers proforma invoices are made for.</p>
      </div>
      <VendorsTable dealers />
    </div>
  );
}
