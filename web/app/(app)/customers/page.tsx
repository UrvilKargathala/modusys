import { CustomersTable } from "@/components/customers/customers-table";

export default function CustomersPage() {
  return (
    <div className="-mx-3 flex flex-col gap-6 lg:-mx-5">
      <div className="pl-4">
        <h1 className="font-heading text-2xl font-semibold text-grey-900">Customer Master</h1>
        <p className="text-sm font-body text-grey-500">Manage your customer records.</p>
      </div>
      <CustomersTable />
    </div>
  );
}
