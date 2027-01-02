"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setSessionUser, useCurrentUser } from "@/lib/auth/session";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";
import { toastStore } from "@/lib/store/toast-store";
import { useUnsaved } from "@/lib/unsaved/use-unsaved";

const schema = z.object({ name: z.string().trim().min(1, "Name is required").max(80, "Use 80 characters or fewer") });
type Values = z.infer<typeof schema>;

export function NameForm({ userId, name }: { userId: string; name: string }) {
  const router = useRouter();
  const currentUser = useCurrentUser();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty, isValid },
  } = useForm<Values>({ resolver: zodResolver(schema), mode: "onChange", defaultValues: { name } });
  useUnsaved(isDirty, "your profile");

  const save = async (values: Values) => {
    const res = await fetch(`/api/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    }).catch(() => null);
    if (!res?.ok) {
      toastStore.show("Could not save your name. Try again.", "error");
      return;
    }
    reset(values);
    if (currentUser.id === userId) setSessionUser({ ...currentUser, name: values.name });
    toastStore.show("Name updated");
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit(save)} noValidate className="flex flex-col gap-1.5">
      <Label htmlFor="account-name">Name *</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Input id="account-name" autoComplete="name" aria-invalid={!!errors.name} aria-describedby={errors.name ? "account-name-error" : undefined} disabled={isSubmitting} className="min-w-48 flex-1" {...register("name")} />
        <Button {...SAVE_BUTTON} type="submit" disabled={!isDirty || !isValid || isSubmitting}>
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Save
        </Button>
      </div>
      {errors.name && <span id="account-name-error" className="text-xs font-body text-error">{errors.name.message}</span>}
    </form>
  );
}
