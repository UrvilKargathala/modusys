"use client";

import { SelectField } from "@/components/shared/select-field";
import { useCustomers } from "@/lib/store/customers-store";
import { shortAddress } from "@shared/customer-address";

export function CustomerSelect({ emptyLabel, className, ...props }: Omit<React.ComponentProps<typeof SelectField>, "children"> & { emptyLabel: string }) {
  const customers = useCustomers();
  return (
    <SelectField
      {...props}
      searchPlaceholder="Search name or address"
      menuClassName="w-(--anchor-width) min-w-72"
      className={className ?? "w-full rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary"}
    >
      <option value="">{emptyLabel}</option>
      {customers.map((c) => (
        <option key={c.id} value={c.id} data-hint={shortAddress(c)}>
          {c.name}
        </option>
      ))}
    </SelectField>
  );
}
