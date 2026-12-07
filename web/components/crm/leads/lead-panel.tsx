"use client";

import { useEffect, useState } from "react";
import { ArrowRight, History, Mail, Phone, Ticket, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/shared/select-field";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { stageColorTokens } from "@shared/constants/pipelineStages";
import {
  leadLostReasons,
  leadSourceLabel,
  leadStatuses,
  leadWants,
  type LeadStatus,
} from "@shared/constants/leads";
import { customerWhatsAppLink } from "@shared/constants/websiteInquiries";
import { leadPanelStore, leadsStore, useLeads, useOpenLeadId, type Lead, type LeadPatch } from "@/lib/store/leads-store";
import { customerPanelStore } from "@/lib/store/customer-panel-store";
import { useOrgUsers } from "@/lib/store/users-store";
import { useCurrentUser } from "@/lib/session";
import { toastStore } from "@/lib/store/toast-store";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { dmyTime, fromIstInput, toIstInput } from "@/components/crm/leads/lead-format";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-body text-grey-500">
      {label}
      {children}
    </label>
  );
}

/** Text field that saves on blur; keyed by value so it resets when the lead changes. */
function BlurInput({ lead, field, placeholder, type = "text", onSave }: {
  lead: Lead;
  field: "name" | "phone" | "email" | "area";
  placeholder?: string;
  type?: string;
  onSave: (p: LeadPatch) => void;
}) {
  return (
    <Input
      key={`${lead.id}-${lead[field]}`}
      type={type}
      inputMode={field === "phone" ? "tel" : undefined}
      defaultValue={lead[field]}
      placeholder={placeholder}
      onBlur={(e) => {
        const v = e.target.value.trim();
        if (v !== lead[field]) onSave({ [field]: v });
      }}
    />
  );
}

export function LeadPanel() {
  const id = useOpenLeadId();
  const leads = useLeads();
  const users = useOrgUsers();
  const me = useCurrentUser();
  const lead = id ? leads.find((l) => l.id === id) : undefined;
  const [note, setNote] = useState({ id: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [confirmEarly, setConfirmEarly] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const noteText = note.id === id ? note.text : "";
  const isAdmin = me.role === "super-admin" || me.role === "admin";

  useEffect(() => {
    if (!id) return;
    leadsStore.loadOne(id).catch((e) => toastStore.show(e.message, "error"));
  }, [id]);

  const save = async (p: LeadPatch, msg = "Saved") => {
    if (!lead) return;
    try {
      await leadsStore.update(lead.id, p);
      toastStore.show(msg, "success");
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not save", "error");
    }
  };

  const addNote = async () => {
    if (!lead || !noteText.trim()) return;
    setBusy(true);
    try {
      await leadsStore.addNote(lead.id, noteText.trim());
      setNote({ id: lead.id, text: "" });
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not add note", "error");
    } finally {
      setBusy(false);
    }
  };

  const moveToTicket = async () => {
    if (!lead) return;
    setBusy(true);
    try {
      const customerId = await leadsStore.moveToTicket(lead.id);
      toastStore.show(`${lead.name || lead.phone} moved to Tickets`, "success", {
        action: { label: "Open ticket", onClick: () => { leadPanelStore.close(); customerPanelStore.open(customerId); } },
      });
    } catch (e) {
      toastStore.show(e instanceof Error ? e.message : "Could not move", "error");
    } finally {
      setBusy(false);
    }
  };

  const status = lead ? leadStatuses.find((s) => s.key === lead.status) : undefined;
  const colors = stageColorTokens[status?.color ?? "grey"];
  const wa = lead?.phone ? customerWhatsAppLink(lead.phone, lead.name) : null;
  const activeUsers = users.filter((u) => u.status === "active");
  const nameOf = (uid: string | null) => (uid ? users.find((u) => u.id === uid)?.name ?? "Someone" : "System");
  const atAdvance = lead?.status === "advance-paid";

  return (
    <>
      <Sheet open={id !== null} onOpenChange={(open) => !open && leadPanelStore.close()}>
        <SheetContent
          side="right"
          className="flex flex-col gap-0 p-0 data-[side=right]:w-screen sm:data-[side=right]:w-full sm:data-[side=right]:max-w-[480px]"
          showCloseButton={false}
        >
          {!lead ? (
            <div className="flex flex-col gap-4 p-5">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="flex flex-col gap-3 border-b border-grey-100 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-col gap-1">
                    <SheetTitle className="font-heading text-lg font-semibold text-grey-900">
                      {lead.name || lead.phone || lead.email || "Unknown"}
                    </SheetTitle>
                    <span className="text-xs font-body text-grey-500">
                      {leadSourceLabel(lead.source)} · received <span className="font-number">{dmyTime(lead.receivedAt)}</span>
                      {lead.repeatCount > 0 && <> · contacted <span className="font-number">{lead.repeatCount + 1}</span> times</>}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {me.role === "super-admin" && (
                      <Button variant="ghost" size="icon-sm" aria-label="Delete lead" onClick={() => setConfirmDelete(true)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={() => leadPanelStore.close()}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {wa && (
                    <a href={wa} target="_blank" rel="noopener noreferrer"
                      className="flex h-8 items-center gap-1.5 rounded-lg bg-success px-3 text-xs font-body font-medium text-white hover:opacity-90">
                      <WhatsAppIcon className="h-4 w-4" /> WhatsApp
                    </a>
                  )}
                  {lead.phone && (
                    <a href={`tel:${lead.phone}`}
                      className="flex h-8 items-center gap-1.5 rounded-lg border border-grey-100 bg-card px-3 text-xs font-body font-medium text-grey-700 hover:bg-light-600">
                      <Phone className="h-3.5 w-3.5" /> Call
                    </a>
                  )}
                  {lead.email && (
                    <a href={`mailto:${lead.email}`}
                      className="flex h-8 items-center gap-1.5 rounded-lg border border-grey-100 bg-card px-3 text-xs font-body font-medium text-grey-700 hover:bg-light-600">
                      <Mail className="h-3.5 w-3.5" /> Email
                    </a>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto scrollbar-thin">
                {/* Status, owner, Tickets */}
                <div className="flex flex-col gap-3 border-b border-grey-100 p-5">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Status">
                      <SelectField value={lead.status} onChange={(e) => save({ status: e.target.value as LeadStatus }, "Status updated")}>
                        {leadStatuses.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                      </SelectField>
                    </Field>
                    <Field label="Owner">
                      <SelectField value={lead.ownerId ?? ""} onChange={(e) => save({ ownerId: e.target.value || null }, "Owner updated")}>
                        <option value="">No owner</option>
                        {activeUsers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                      </SelectField>
                    </Field>
                  </div>
                  {lead.status === "lost" && (
                    <Field label="Lost reason">
                      <SelectField value={lead.lostReason} onChange={(e) => save({ lostReason: e.target.value }, "Lost reason saved")}>
                        <option value="">Choose a reason</option>
                        {leadLostReasons.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
                      </SelectField>
                    </Field>
                  )}

                  {lead.customerId ? (
                    <Button variant="outline" size="sm" className="self-start" onClick={() => { leadPanelStore.close(); customerPanelStore.open(lead.customerId!); }}>
                      <Ticket className="h-3.5 w-3.5" /> In Tickets — open ticket
                    </Button>
                  ) : atAdvance ? (
                    <Button size="sm" className="self-start" disabled={busy} onClick={moveToTicket}>
                      <ArrowRight className="h-3.5 w-3.5" /> Move to Tickets
                    </Button>
                  ) : isAdmin ? (
                    <button type="button" onClick={() => setConfirmEarly(true)}
                      className="self-start text-xs font-body text-grey-400 underline-offset-2 hover:text-primary hover:underline">
                      Move to Tickets before Advance paid…
                    </button>
                  ) : (
                    <span className="text-xs font-body text-grey-400">Moves to Tickets once the advance is paid.</span>
                  )}

                  {lead.previousLeadId && (
                    <button type="button" onClick={() => leadPanelStore.open(lead.previousLeadId!)}
                      className="flex items-center gap-1 self-start text-xs font-body text-secondary hover:underline">
                      <History className="h-3.5 w-3.5" /> Contacted us before (a Lost lead) — open it
                    </button>
                  )}
                </div>

                {/* Details */}
                <div className="flex flex-col gap-3 border-b border-grey-100 p-5">
                  <h3 className="font-heading text-sm font-semibold text-grey-800">Details</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Name"><BlurInput lead={lead} field="name" placeholder="Unknown" onSave={save} /></Field>
                    <Field label="Phone"><BlurInput lead={lead} field="phone" type="tel" placeholder="+91…" onSave={save} /></Field>
                    <Field label="Email"><BlurInput lead={lead} field="email" type="email" onSave={save} /></Field>
                    <Field label="Area / city"><BlurInput lead={lead} field="area" placeholder="Vesu, Adajan…" onSave={save} /></Field>
                  </div>
                  <Field label="What they want">
                    <div className="flex flex-wrap gap-1.5">
                      {leadWants.map((w) => {
                        const on = lead.wants.includes(w.key);
                        return (
                          <button key={w.key} type="button"
                            onClick={() => save({ wants: on ? lead.wants.filter((k) => k !== w.key) : [...lead.wants, w.key] })}
                            className={cn("rounded-full border px-2.5 py-1 text-xs font-body transition-colors",
                              on ? "border-primary bg-primary-transparent text-primary" : "border-grey-100 bg-card text-grey-600 hover:border-primary/40")}>
                            {w.label}
                          </button>
                        );
                      })}
                    </div>
                  </Field>
                  <Field label="Received at (IST)">
                    <Input key={`${lead.id}-${lead.receivedAt}`} type="datetime-local" defaultValue={toIstInput(lead.receivedAt)}
                      onBlur={(e) => {
                        if (!e.target.value) return;
                        const iso = fromIstInput(e.target.value);
                        if (iso !== new Date(lead.receivedAt).toISOString()) void save({ receivedAt: iso });
                      }} />
                  </Field>
                  <Field label="Message / call notes">
                    <textarea key={`${lead.id}-msg-${lead.message}`} defaultValue={lead.message} rows={4}
                      onBlur={(e) => e.target.value.trim() !== lead.message && save({ message: e.target.value.trim() })}
                      className="w-full resize-none rounded-lg border border-grey-100 bg-card p-2.5 text-sm font-body text-grey-800 outline-none focus:border-primary" />
                  </Field>
                </div>

                {/* Notes & history */}
                <div className="flex flex-col gap-3 p-5">
                  <h3 className="font-heading text-sm font-semibold text-grey-800">Notes & history</h3>
                  <textarea value={noteText} onChange={(e) => setNote({ id: lead.id, text: e.target.value })}
                    onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void addNote(); }}
                    rows={2} placeholder="Internal note (only the team sees this)"
                    className="w-full resize-none rounded-lg border border-grey-100 bg-card p-2.5 text-sm font-body outline-none focus:border-primary" />
                  <Button size="sm" className="self-end" disabled={!noteText.trim() || busy} onClick={addNote}>Add note</Button>
                  <ol className="flex flex-col gap-2">
                    {(lead.events ?? []).map((ev) => (
                      <li key={ev.id} className="rounded-lg border border-grey-100 p-2.5 text-sm font-body"
                        style={{ backgroundColor: ev.kind === "note" ? colors.light : "var(--color-grey-transparent)" }}>
                        <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-grey-400">
                          <span>{nameOf(ev.userId)}{ev.source && ev.kind !== "note" ? ` · ${leadSourceLabel(ev.source)}` : ""}</span>
                          <span className="font-number">{dmyTime(ev.createdAt)}</span>
                        </div>
                        <p className={cn("whitespace-pre-wrap break-words", ev.kind === "note" ? "text-grey-800" : "text-grey-600")}>{ev.text}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmEarly} onOpenChange={setConfirmEarly}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Move to Tickets now?</AlertDialogTitle>
            <AlertDialogDescription>
              This lead is not at Advance paid yet. Tickets is meant for paying customers only. Move it anyway?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={moveToTicket}>Yes, move</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this lead?</AlertDialogTitle>
            <AlertDialogDescription>It disappears from Leads and from the reports. A ticket it already became is not touched.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!lead) return;
                try {
                  await leadsStore.remove(lead.id);
                  leadPanelStore.close();
                  toastStore.show("Lead deleted", "success");
                } catch (e) {
                  toastStore.show(e instanceof Error ? e.message : "Could not delete", "error");
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
