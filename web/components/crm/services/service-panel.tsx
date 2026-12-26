"use client";

import { useState, type ReactNode } from "react";
import { Pencil, Phone, Trash2, Users } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { AttachedFiles } from "@/components/shared/attached-files";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { SelectField } from "@/components/shared/select-field";
import { TASK_FILE_RULES } from "@/components/crm/tasks/task-files";
import { useCurrentUser } from "@/lib/auth/session";
import { customerPanelStore } from "@/lib/store/customer-panel-store";
import { servicesStore, type Service } from "@/lib/store/services-store";
import { toastStore } from "@/lib/store/toast-store";
import { canDeleteService, canRemoveServiceFile, serviceStatuses, type ServiceStatus } from "@shared/services";
import { dmy } from "@/components/crm/services/service-date";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs font-body text-grey-400">{label}</span>
      <div className="min-w-0 text-sm font-body text-grey-800">{children}</div>
    </div>
  );
}

export function ServicePanel({
  service,
  customerName,
  customerOpens,
  nameOf,
  onEdit,
  onClose,
}: {
  service: Service;
  customerName: string;
  customerOpens: boolean;
  nameOf: (userId: string | null) => string;
  onEdit: () => void;
  onClose: () => void;
}) {
  const me = useCurrentUser();
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const changeStatus = async (status: ServiceStatus) => {
    setSaving(true);
    try {
      await servicesStore.update(service.id, { status });
      toastStore.show("Status saved", "success");
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not save the status", "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    try {
      await servicesStore.remove(service.id);
      toastStore.show("Service deleted", "success");
      onClose();
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not delete the service", "error");
    }
  };

  return (
    <>
      <Sheet open onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side="right"
          className="flex flex-col gap-0 p-0 data-[side=right]:w-screen sm:data-[side=right]:w-full sm:data-[side=right]:max-w-[420px]"
          showCloseButton
        >
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
            <div className="flex flex-col gap-1.5 pr-8">
              <SheetTitle className="font-heading text-lg font-semibold text-grey-900">{customerName}</SheetTitle>
              <p className="whitespace-pre-wrap break-words text-sm font-body text-grey-700">{service.work}</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Fact label="Status">
                <SelectField
                  aria-label="Change status"
                  value={service.status}
                  disabled={saving}
                  onChange={(e) => void changeStatus(e.target.value as ServiceStatus)}
                  className="w-full rounded-lg border border-grey-100 bg-card px-3 py-1.5 text-sm font-body text-grey-900 outline-none focus:border-primary"
                >
                  {serviceStatuses.map((s) => (
                    <option key={s.key} value={s.key}>{s.label}</option>
                  ))}
                </SelectField>
              </Fact>
              <Fact label="Date"><span className="font-number">{dmy(service.date) || "Not set"}</span></Fact>
              <Fact label="Assigned to">{nameOf(service.assigneeId)}</Fact>
              <Fact label="Added by">{nameOf(service.createdById)}</Fact>
              {service.phone && (
                <Fact label="Phone">
                  <a href={`tel:${service.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 font-number text-primary hover:underline">
                    <Phone className="h-3.5 w-3.5" />
                    {service.phone}
                  </a>
                </Fact>
              )}
              {service.customerId && customerOpens && (
                <Fact label="Customer">
                  <button
                    type="button"
                    onClick={() => {
                      const id = service.customerId;
                      onClose();
                      if (id) customerPanelStore.open(id);
                    }}
                    className="inline-flex items-center gap-1.5 text-left text-primary hover:underline"
                  >
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    Open customer
                  </button>
                </Fact>
              )}
              {service.doneAt && <Fact label="Done on"><span className="font-number">{dmy(service.doneAt)}</span></Fact>}
            </div>

            <AttachedFiles
              files={service.files}
              rules={TASK_FILE_RULES}
              owner={customerName}
              inputLabel="Add files to this service"
              emptyText="No files yet. Add photos, videos, PDF, Word, Excel or AutoCAD files, up to 100 MB each."
              sourceOf={(f) => nameOf(f.uploadedById)}
              removeNote={`will be removed from this service.${service.customerId ? " It stays in the customer's Media." : " This cannot be undone."}`}
              canRemove={(f) => canRemoveServiceFile(me, service, f)}
              onUpload={(files, onProgress) => servicesStore.addFiles(service.id, files, onProgress)}
              onRemove={(fileId) => servicesStore.removeFile(service.id, fileId)}
            />

            <div className="mt-auto flex gap-2 pt-2">
              <Button variant="outline" className="flex-1" onClick={onEdit}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
              {canDeleteService(me) && (
                <Button variant="outline" className="text-error" onClick={() => setDeleting(true)}>
                  <Trash2 className="h-4 w-4" /> Delete
                </Button>
              )}
            </div>
          </div>
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Delete this service?"
        description={`The service for ${customerName} will be removed from the list.`}
        onConfirm={remove}
      />
    </>
  );
}
