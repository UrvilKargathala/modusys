"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { signOutEverywhere } from "@/lib/auth/session";
import { toastStore } from "@/lib/store/toast-store";

export function SignOutEverywhere() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    setBusy(true);
    const ok = await signOutEverywhere();
    setBusy(false);
    if (!ok) {
      toastStore.show("Could not sign out of all devices. Try again.", "error");
      return;
    }
    setOpen(false);
    router.push("/sign-in");
  };

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-grey-100 bg-card p-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-base font-semibold text-grey-900">Sign out of all devices</h2>
        <p className="text-sm font-body text-grey-500">
          Ends your login on every computer, browser and phone, including this one. Use it if you lost a phone or
          signed in on a shared computer.
        </p>
      </div>
      <Button type="button" variant="outline" className="self-start" onClick={() => setOpen(true)}>
        <LogOut className="h-4 w-4" />
        Sign out everywhere
      </Button>

      <AlertDialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out of all devices?</AlertDialogTitle>
            <AlertDialogDescription>
              You will be signed out here and on every other computer and phone. You can sign in again with your
              password.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirm} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign out everywhere
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
