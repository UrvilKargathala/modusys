import { VendorsTable } from "@/components/purchase-orders/vendors-table";

export default function VendorsPage() {
  return (
    <div className="-mx-3 flex flex-col gap-6 lg:-mx-5">
      <div className="pl-4">
        <h1 className="font-heading text-2xl font-semibold text-grey-900">Vendor Master</h1>
        <p className="text-sm font-body text-grey-500">Vendors purchase orders are sent to.</p>
      </div>
      <VendorsTable />
    </div>
  );
}
