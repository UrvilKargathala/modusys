"use client";

import { cleanShortCode } from "@shared/quote-number";
import { ColorPicker } from "@/components/ui/color-picker";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { materialSpecStore, useMaterialItems } from "@/lib/store/material-spec-store";
import { parseFinishRule, type MaterialCategory, type MaterialCategoryKey, type MaterialItem } from "@shared/models/material";
import { useCloseGuard } from "@/lib/unsaved/use-unsaved";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";

const itemSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string(),
});

type ItemFormValues = z.infer<typeof itemSchema>;

export function MaterialItemFormDialog({
  open,
  onOpenChange,
  category,
  item,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: MaterialCategory;
  item?: MaterialItem;
  onSubmit: (values: ItemFormValues) => void;
}) {
  const isEdit = !!item;
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting, isValid },
  } = useForm<ItemFormValues>({
    resolver: zodResolver(itemSchema),
    mode: "onChange",
    defaultValues: { name: "", description: "" },
  });

  const lib = category.key.startsWith("proforma") ? "proforma" : "purchase";
  const rawItems = useMaterialItems("raw-material-type");
  const internals = useMaterialItems(`${lib}-internal` as MaterialCategoryKey);
  const externals = useMaterialItems(`${lib}-internal` as MaterialCategoryKey);
  const [ruleWhere, setRuleWhere] = useState("");
  const [ruleInternal, setRuleInternal] = useState("");
  const [ruleExternal, setRuleExternal] = useState("");
  const change = useCloseGuard(open, { ...watch(), ruleWhere, ruleInternal, ruleExternal }, "this item", (next) => { if (!next) reset(); onOpenChange(next); });

  const label = (i: { name: string; description: string }) => `${i.description} — ${i.name}`;
  useEffect(() => {
    if (!open) return;
    const r = parseFinishRule(item?.description ?? "");
    setRuleWhere(r.where);
    setRuleInternal(r.internal);
    setRuleExternal(r.external);
    reset(item ? { name: item.name, description: item.description } : { name: "", description: "" });
  }, [open, item, reset]);

  const brandCode = !!category.brandAndCode;

  const submit = (values: ItemFormValues) => {
    if (category.finishRule) {
      if (!ruleWhere) {
        setError("name", { message: "Pick where to use it" });
        return;
      }
      if (!ruleInternal && !ruleExternal) {
        setError("name", { message: "Pick an internal or external colour" });
        return;
      }
      onSubmit({ name: values.name.trim(), description: `${ruleWhere}|${ruleInternal}|${ruleExternal}` });
      onOpenChange(false);
      return;
    }
    if (brandCode) {
      if (!values.description.trim()) {
        setError("description", { message: "Brand is required" });
        return;
      }
      const taken = materialSpecStore
        .getSnapshot()
        .some(
          (i) =>
            i.category === category.key &&
            !i.deleted &&
            i.id !== item?.id &&
            i.name.trim().toLowerCase() === values.name.trim().toLowerCase() &&
            i.description.trim().toLowerCase() === values.description.trim().toLowerCase()
        );
      if (taken) {
        setError("name", { message: "This brand and colour code already exist." });
        return;
      }
      onSubmit({ name: values.name.trim(), description: values.description.trim() });
      onOpenChange(false);
      return;
    }
    if (materialSpecStore.isNameTaken(category.key, values.name, item?.id)) {
      setError("name", { message: `This ${category.label.toLowerCase()} name already exists.` });
      return;
    }
    if (category.shortCode) {
      const code = cleanShortCode(values.description);
      const usedBy = code && materialSpecStore.getSnapshot().find((i) => i.category === category.key && !i.deleted && i.id !== item?.id && i.description === code);
      if (usedBy) {
        setError("description", { message: `${usedBy.name} already uses ${code}.` });
        return;
      }
      onSubmit({ name: values.name.trim(), description: code });
      onOpenChange(false);
      return;
    }
    onSubmit(category.statusColour ? { ...values, description: values.description || "#fde68a" } : values);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit ${category.label}` : `Add ${category.label}`}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update this entry." : `Add a new ${category.label.toLowerCase()} option.`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-4">
          {brandCode && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mi-brand">Brand *</Label>
              <Input id="mi-brand" placeholder="e.g. Dorby Laminate" {...register("description")} />
              {errors.description && <span className="text-xs font-body text-error">{errors.description.message}</span>}
            </div>
          )}

          {category.codeAndName && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mi-code">Code</Label>
              <Input id="mi-code" placeholder="e.g. PPT-01" {...register("description")} />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="mi-name">{brandCode ? "Colour Code *" : category.finishRule ? "Raw Material *" : "Name *"}</Label>
            {category.finishRule ? (
              <select
                id="mi-name"
                value={watch("name")}
                onChange={(e) => setValue("name", e.target.value, { shouldDirty: true, shouldValidate: true })}
                className="h-9 rounded-lg border border-grey-100 bg-card px-3 text-sm font-body text-grey-900 outline-none focus:border-primary"
              >
                <option value="">Select raw material…</option>
                {rawItems.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
              </select>
            ) : (
              <Input id="mi-name" placeholder={brandCode ? "e.g. EW 79520" : "e.g. Profile Handle — Aluminium"} {...register("name")} />
            )}
            {errors.name && (
              <span className="text-xs font-body text-error">
                {brandCode && errors.name.message === "Name is required" ? "Colour code is required" : errors.name.message}
              </span>
            )}
          </div>

          {category.finishRule && (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mi-where">Where to Use *</Label>
                <select id="mi-where" value={ruleWhere} onChange={(e) => setRuleWhere(e.target.value)} className="h-9 rounded-lg border border-grey-100 bg-card px-3 text-sm font-body text-grey-900 outline-none focus:border-primary">
                  <option value="">Select…</option>
                  <option value="Carcass">Carcass</option>
                  <option value="Shutter">Shutter</option>
                  <option value="Other Panel">Other Panel</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mi-int">Internal Brand & Colour</Label>
                <select id="mi-int" value={ruleInternal} onChange={(e) => setRuleInternal(e.target.value)} className="h-9 rounded-lg border border-grey-100 bg-card px-3 text-sm font-body text-grey-900 outline-none focus:border-primary">
                  <option value="">None</option>
                  {internals.map((c) => <option key={c.id} value={label(c)}>{label(c)}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="mi-ext">External Brand & Colour</Label>
                <select id="mi-ext" value={ruleExternal} onChange={(e) => setRuleExternal(e.target.value)} className="h-9 rounded-lg border border-grey-100 bg-card px-3 text-sm font-body text-grey-900 outline-none focus:border-primary">
                  <option value="">None</option>
                  {externals.map((c) => <option key={c.id} value={label(c)}>{label(c)}</option>)}
                </select>
              </div>
            </>
          )}

          {category.statusColour && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mi-colour">Colour</Label>
              <ColorPicker ariaLabel="Colour" value={watch("description") || "#fde68a"} onChange={(v) => setValue("description", v, { shouldDirty: true })} className="h-9 w-16" />
            </div>
          )}

          {category.shortCode && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mi-short-code">Short Code</Label>
              <Input id="mi-short-code" maxLength={8} placeholder="e.g. SMK" className="uppercase placeholder:normal-case" {...register("description")} />
              {errors.description ? (
                <span className="text-xs font-body text-error">{errors.description.message}</span>
              ) : (
                <span className="text-xs font-body text-grey-400">Shows at the end of the quote number, like QT-141026-03(B)-SMK.</span>
              )}
            </div>
          )}

          {!brandCode && !category.codeAndName && !category.noDescription && !category.shortCode && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="mi-description">
                Description {category.longDescription ? "" : "(optional)"}
              </Label>
              {category.longDescription ? (
                <textarea
                  id="mi-description"
                  rows={3}
                  placeholder="Full spec text — finish, grade, use case"
                  {...register("description")}
                  className="w-full resize-none rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary"
                />
              ) : (
                <Input id="mi-description" placeholder="Short description" {...register("description")} />
              )}
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => change(false)}>
              Cancel
            </Button>
            <Button {...SAVE_BUTTON} type="submit" disabled={isSubmitting || !isValid}>
              {isEdit ? "Save Changes" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
