"use client";

import { useEffect, useState } from "react";
import { Copy, KeyRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { toastStore } from "@/lib/store/toast-store";
import { createLeadApiKey, fetchLeadApiKeys, revokeLeadApiKey, type LeadApiKey } from "@/lib/store/leads-store";
import { dmyTime } from "@/components/crm/leads/lead-format";

// L6 (docs/LEADS_PLAN.md): Super Admin makes and revokes the keys other tools
// use on POST /api/leads. A new key is shown once; Modusys keeps only its hash.
export function LeadApiKeys() {
  const [keys, setKeys] = useState<LeadApiKey[] | null>(null);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<{ id: string; name: string; key: string } | null>(null);
  const [revoking, setRevoking] = useState<LeadApiKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = () => fetchLeadApiKeys().then(setKeys, (e) => setError(e instanceof Error ? e.message : "Could not load keys"));
  useEffect(() => void load(), []);

  const create = async () => {
    setError("");
    setBusy(true);
    try {
      const { key, row } = await createLeadApiKey(name.trim());
      setFresh({ id: row.id, name: row.name, key });
      setName("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the key");
    }
    setBusy(false);
  };

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text).catch(() => undefined);
    toastStore.show("Copied", "success");
  };

  const endpoint = typeof window === "undefined" ? "/api/leads" : `${window.location.origin}/api/leads`;

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="text-xs font-body text-grey-500">
        Keys let other tools (ad forms through Zapier, a landing page…) add leads. They send <span className="font-number">POST {endpoint}</span> with the
        key in an <span className="font-number">X-API-Key</span> header. 60 calls a minute per key. Nothing is ever sent back to the customer.
      </p>

      <section className="flex flex-col gap-2 rounded-lg border border-grey-100 bg-card p-4">
        <h3 className="text-base font-heading font-semibold text-grey-900">New key</h3>
        <div className="flex flex-wrap gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Where it is used, e.g. Zapier – Meta ads" className="max-w-sm" maxLength={80} />
          <Button onClick={create} disabled={busy || name.trim().length < 2}>
            <KeyRound className="h-4 w-4" />
            Create key
          </Button>
        </div>
        {error && <p className="text-sm font-body text-error">{error}</p>}
        {fresh && (
          <div className="flex flex-col gap-2 rounded-lg bg-warning-transparent p-3">
            <p className="text-sm font-body font-medium text-grey-800">
              Key for “{fresh.name}”. Copy it now: it is shown only once.
            </p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 break-all rounded-md bg-card px-2 py-1.5 text-xs font-number text-grey-800">{fresh.key}</code>
              <Button variant="outline" size="sm" onClick={() => copy(fresh.key)}>
                <Copy className="h-4 w-4" />
                Copy
              </Button>
            </div>
            <Button variant="ghost" size="sm" className="w-fit" onClick={() => setFresh(null)}>Done, I saved it</Button>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2 rounded-lg border border-grey-100 bg-card p-4">
        <h3 className="text-base font-heading font-semibold text-grey-900">Keys</h3>
        {keys && keys.length === 0 ? (
          <EmptyState icon={KeyRound} message="No keys yet." />
        ) : (
          <table className="w-full text-sm font-body">
            <thead>
              <tr className="border-b border-grey-100 text-left text-xs text-grey-500">
                <th className="px-2 py-2 font-medium">Name</th>
                <th className="px-2 py-2 font-medium">Created</th>
                <th className="px-2 py-2 font-medium">Last used</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {(keys ?? []).map((k) => (
                <tr key={k.id} className={cn("border-b border-grey-100 last:border-0", k.revokedAt && "text-grey-400")}>
                  <td className="px-2 py-2">{k.name}</td>
                  <td className="px-2 py-2 font-number">{dmyTime(k.createdAt)}</td>
                  <td className="px-2 py-2 font-number">{k.lastUsedAt ? dmyTime(k.lastUsedAt) : "Never"}</td>
                  <td className="px-2 py-2 text-right">
                    {k.revokedAt ? (
                      <span className="text-xs">Revoked {dmyTime(k.revokedAt)}</span>
                    ) : (
                      <Button variant="ghost" size="sm" className="text-error" onClick={() => setRevoking(k)}>Revoke</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <ConfirmDialog
        open={!!revoking}
        onOpenChange={(o) => !o && setRevoking(null)}
        title={`Revoke “${revoking?.name ?? ""}”?`}
        description="Anything using this key stops adding leads at once. This cannot be undone; make a new key if it is needed again."
        confirmLabel="Revoke"
        onConfirm={async () => {
          if (!revoking) return;
          try {
            await revokeLeadApiKey(revoking.id);
            if (fresh?.id === revoking.id) setFresh(null);
            toastStore.show("Key revoked", "success");
            await load();
          } catch (e) {
            toastStore.show(e instanceof Error ? e.message : "Could not revoke", "error");
          }
          setRevoking(null);
        }}
      />
    </div>
  );
}
