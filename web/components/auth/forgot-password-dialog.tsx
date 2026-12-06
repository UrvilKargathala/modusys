"use client";

import { useState } from "react";
import { ShieldAlert } from "lucide-react";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

// Super Admin-mediated reset is the permanent design for this app (business
// confirmed) — no real reset-email infra, so this just points the user at
// their admin instead of pretending to send anything.
// Liquid Glass pilot: drawn as a GlassDialog.
export function ForgotPasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  return (
    <GlassDialog
      open={open}
      onOpenChange={(next: boolean) => {
        if (!next) {
          setSent(false);
          setEmail("");
        }
        onOpenChange(next);
      }}
    >
      <GlassDialogContent className="font-body">
        <GlassDialogTitle className="font-heading">Reset your password</GlassDialogTitle>
        {sent ? (
          <GlassDialogDescription>
            <span className="flex items-start gap-2 text-left text-info">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              Contact your admin to reset your password. Passwords in this app are set by your organization&apos;s Super Admin.
            </span>
          </GlassDialogDescription>
        ) : (
          <>
            <GlassDialogDescription>Enter your account email to continue.</GlassDialogDescription>
            <div className="mt-3 flex flex-col gap-1.5 text-left">
              <Label htmlFor="forgot-email">Email</Label>
              <Input
                id="forgot-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </>
        )}
        <GlassDialogFooter>
          {sent ? (
            <GlassDialogClose variant="solid" className="bg-[#288AB8]!">OK</GlassDialogClose>
          ) : (
            <>
              <GlassDialogClose>Cancel</GlassDialogClose>
              <GlassButton
                material="tinted"
                disabled={!email}
                onClick={() => setSent(true)}
                className="bg-[#288AB8] text-white"
              >
                Continue
              </GlassButton>
            </>
          )}
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}
