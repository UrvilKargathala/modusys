"use client";

import { useEffect, useRef } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/shared/select-field";
import { TaskFilePicker, usePickedFiles } from "@/components/crm/tasks/task-files";
import { UserPicker } from "@/components/crm/tasks/user-picker";
import { useCurrentUser } from "@/lib/auth/session";
import { typedNote } from "@/lib/capital-first";
import { useCustomers } from "@/lib/store/customers-store";
import { servicesStore, type Service } from "@/lib/store/services-store";
import { toastStore } from "@/lib/store/toast-store";
import { istDateString } from "@shared/attendance-config";
import { shortAddress } from "@shared/customer-address";
import { serviceInput, serviceStatuses, type ServiceInput } from "@shared/services";

const BOX = "w-full rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary";

function Problem({ text }: { text?: string }) {
  return text ? <span role="alert" className="text-xs font-body text-error">{text}</span> : null;
}

export function ServiceFormDialog({ service, onClose }: { service?: Service; onClose: () => void }) {
  const customers = useCustomers();
  const me = useCurrentUser();
  const { picked, setPicked, uploadPicked } = usePickedFiles(servicesStore.uploadFile);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ServiceInput>({
    resolver: zodResolver(serviceInput),
    defaultValues: {
      customerId: service?.customerId ?? "",
      customerName: service?.customerName ?? "",
      phone: service?.phone ?? "",
      work: service?.work ?? "",
      date: service ? service.date : istDateString(),
      assigneeId: service ? service.assigneeId ?? "" : me.id,
      status: service?.status ?? "open",
    },
  });
  const customerId = useWatch({ control, name: "customerId" });
  const goneCustomer = service?.customerId && !customers.some((c) => c.id === service.customerId) ? service : null;
  const work = register("work");

  const onSubmit = async (values: ServiceInput) => {
    const files = await uploadPicked(() => open.current);
    if (!files) return;
    try {
      if (service) await servicesStore.update(service.id, values);
      else await servicesStore.create(values, files);
      toastStore.show(service ? "Service saved" : "Service added", "success");
      onClose();
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not save the service", "error");
    }
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{service ? "Edit Service" : "Add Service"}</DialogTitle>
          <DialogDescription>Work after installation, such as a repair or a complaint.</DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="service-customer">Customer</Label>
            <Controller
              control={control}
              name="customerId"
              render={({ field }) => (
                <SelectField
                  id="service-customer"
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  searchPlaceholder="Search name or address"
                  menuClassName="w-(--anchor-width) min-w-72"
                  className={BOX}
                >
                  <option value="">Not in the list, type a name</option>
                  {goneCustomer && <option value={goneCustomer.customerId ?? ""}>{goneCustomer.customerName}</option>}
                  {customers.map((c) => (
                    <option key={c.id} value={c.id} data-hint={shortAddress(c)}>
                      {c.name}
                    </option>
                  ))}
                </SelectField>
              )}
            />
          </div>

          {customerId === "" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="service-name">Name</Label>
                <Input id="service-name" autoComplete="off" aria-invalid={!!errors.customerName} {...register("customerName")} />
                <Problem text={errors.customerName?.message} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="service-phone">Phone (optional)</Label>
                <Input id="service-phone" type="tel" autoComplete="off" className="font-number" aria-invalid={!!errors.phone} {...register("phone")} />
                <Problem text={errors.phone?.message} />
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="service-work">What needs to be done</Label>
            <textarea
              id="service-work"
              rows={3}
              placeholder="e.g. Drawer channel is loose"
              aria-invalid={!!errors.work}
              {...work}
              onChange={(e) => {
                typedNote(e);
                void work.onChange(e);
              }}
              className={`${BOX} resize-none`}
            />
            <Problem text={errors.work?.message} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="service-date">Date</Label>
              <Input id="service-date" type="date" className="font-number" {...register("date")} />
              <Problem text={errors.date?.message} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="service-status">Status</Label>
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <SelectField id="service-status" value={field.value} onChange={(e) => field.onChange(e.target.value)} className={BOX}>
                    {serviceStatuses.map((s) => (
                      <option key={s.key} value={s.key}>{s.label}</option>
                    ))}
                  </SelectField>
                )}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="service-assignee">Assigned to</Label>
            <Controller
              control={control}
              name="assigneeId"
              render={({ field }) => <UserPicker id="service-assignee" value={field.value} onChange={field.onChange} />}
            />
            <Problem text={errors.assigneeId?.message} />
          </div>

          {!service && (
            <div className="flex flex-col gap-1.5">
              <Label>Files (optional)</Label>
              <TaskFilePicker picked={picked} onChange={setPicked} disabled={isSubmitting} inputLabel="Add files to the new service" />
            </div>
          )}

          <DialogFooter>
            <Button type="submit" disabled={isSubmitting} className="w-full">
              {isSubmitting ? (picked.length > 0 ? "Uploading files…" : "Saving…") : service ? "Save" : "Add Service"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
