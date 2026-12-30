"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { InviteForm } from "@/components/users/invite-form";
import { useGuardedClose } from "@/lib/unsaved/use-unsaved";

export function AccessModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [edited, setEdited] = useState(false);
  const change = useGuardedClose(open && edited, "this user", onOpenChange);

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add user</DialogTitle>
          <DialogDescription>Create a login for a teammate. They can sign in straight away with this password.</DialogDescription>
        </DialogHeader>
        {open && <InviteForm onDone={() => onOpenChange(false)} onEdited={setEdited} />}
      </DialogContent>
    </Dialog>
  );
}
