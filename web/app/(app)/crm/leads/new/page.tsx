"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Repeat } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { leadPhoneKey, leadSources, leadStatusLabel, leadWants } from "@shared/constants/leads";
import { leadPanelStore, leadsStore, useLeads } from "@/lib/store/leads-store";
import { toastStore } from "@/lib/store/toast-store";
import { fromIstInput, toIstInput } from "@/components/crm/leads/lead-format";
import { typedNote } from "@/lib/capital-first";
import { useEdited, useUnsaved } from "@/lib/unsaved/use-unsaved";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";

const QUICK_SOURCES = ["phone-call", "whatsapp", "instagram", "google-profile", "walk-in", "other"];

const chip = (on: boolean) =>
  cn(
    "flex h-10 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-body font-medium transition-colors",
    on ? "border-primary bg-primary-transparent text-primary" : "border-grey-100 bg-card text-grey-600 hover:bg-light-600",
  );

export default function QuickAddLeadPage() {
  const router = useRouter();
  const leads = useLeads();
  const [source, setSource] = useState("");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [wants, setWants] = useState<string[]>([]);
  const [area, setArea] = useState("");
  const [message, setMessage] = useState("");
  const [receivedAt, setReceivedAt] = useState(() => toIstInput(new Date().toISOString()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useUnsaved(useEdited(true, { source, phone, name, wants, area, message, receivedAt }), "this lead");

  const key = leadPhoneKey(phone);
  const existing = useMemo(
    () => (key ? leads.find((l) => l.phoneKey === key && l.status !== "lost") : undefined),
    [leads, key],
  );
  const digits = phone.replace(/\D/g, "").length;

  const save = async () => {
    setError("");
    if (!source) return setError("Pick where the lead came from.");
    if (digits < 10) return setError("Enter the 10-digit phone number.");
    setSaving(true);
    try {
      const { lead, result } = await leadsStore.quickAdd({
        source,
        phone,
        name,
        area,
        wants,
        message,
        receivedAt: fromIstInput(receivedAt),
        mergeIntoId: existing?.id,
      });
      toastStore.show(result === "created" ? `Lead added: ${lead.name || lead.phone}` : `Added to ${lead.name || lead.phone}`, "success");
      leadPanelStore.open(lead.id);
      router.push("/crm?tab=leads");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save lead");
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-5 pb-6">
      <div className="flex items-center gap-2">
        <Link href="/crm?tab=leads" aria-label="Back to Leads" className={buttonVariants({ variant: "ghost", size: "icon-sm" })}>
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-2xl font-heading font-semibold text-grey-900">Quick add lead</h1>
      </div>

      <section className="flex flex-col gap-2">
        <Label>Where from?</Label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {QUICK_SOURCES.map((k) => (
            <button key={k} type="button" onClick={() => setSource(k)} className={chip(source === k)} aria-pressed={source === k}>
              {source === k && <Check className="h-4 w-4" />}
              {leadSources.find((s) => s.key === k)?.label}
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <Label htmlFor="ql-phone">Phone</Label>
        <Input
          id="ql-phone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="98765 43210"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="h-11 font-number text-base"
        />
        {existing && (
          <div className="flex items-start gap-2 rounded-lg bg-orange-transparent px-3 py-2 text-sm font-body text-orange">
            <Repeat className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Existing lead: <b>{existing.name || existing.phone}</b>, {leadStatusLabel(existing.status)}. Saving adds this contact to it.
            </span>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <Label htmlFor="ql-name">Name</Label>
        <Input id="ql-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className="h-11 text-base" />
      </section>

      <section className="flex flex-col gap-2">
        <Label>What they want</Label>
        <div className="flex flex-wrap gap-2">
          {leadWants.map((w) => {
            const on = wants.includes(w.key);
            return (
              <button
                key={w.key}
                type="button"
                aria-pressed={on}
                onClick={() => setWants(on ? wants.filter((x) => x !== w.key) : [...wants, w.key])}
                className={chip(on)}
              >
                {w.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <Label htmlFor="ql-area">Area</Label>
        <Input id="ql-area" value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. Bopal, Ahmedabad" className="h-11 text-base" />
      </section>

      <section className="flex flex-col gap-2">
        <Label htmlFor="ql-msg">Message</Label>
        <textarea
          id="ql-msg"
          rows={3}
          value={message}
          onChange={(e) => setMessage(typedNote(e))}
          className="rounded-lg border border-grey-100 bg-card px-3 py-2 text-base font-body text-grey-800 outline-none focus:border-primary"
        />
      </section>

      <section className="flex flex-col gap-2">
        <Label htmlFor="ql-at">Received at</Label>
        <Input id="ql-at" type="datetime-local" value={receivedAt} onChange={(e) => setReceivedAt(e.target.value)} className="h-11 font-number text-base" />
      </section>

      {error && <p className="text-sm font-body text-error">{error}</p>}

      <div>
        <Button {...SAVE_BUTTON} className="h-11 w-full text-base" onClick={save} disabled={saving}>
          {saving ? "Saving…" : existing ? "Add to this lead" : "Save lead"}
        </Button>
      </div>
    </div>
  );
}
