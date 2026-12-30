"use client";

import { SelectField } from "@/components/shared/select-field";
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { UnitTypeLinesTabs } from "@/components/templates/unit-type-lines-tabs";
import { MaterialReferenceSelect } from "@/components/templates/material-reference-select";
import { useCabinetTypes } from "@/lib/store/cabinet-type-store";
import { unitTypeStore, type NewUnitTypeInput } from "@/lib/store/unit-type-store";
import type { UnitType } from "@shared/models/unit-type";
import { useCloseGuard } from "@/lib/unsaved/use-unsaved";
import { SAVE_BUTTON } from "@/lib/layout/save-shortcut";

function emptyValues(): NewUnitTypeInput {
  return {
    name: "",
    shortCode: "",
    active: true,
    countComponents: true,
    categoryId: "",
    brandId: "",
    description: "",
    cabinetTypeLinks: [],
    components: [],
    externalFinishes: [],
    otherPanels: [],
    hardware: [],
  };
}

export function UnitTypeFormDialog({
  open,
  onOpenChange,
  item,
  srNo,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: UnitType;
  srNo?: number;
  onSubmit: (values: NewUnitTypeInput) => void;
}) {
  const isEdit = !!item;
  const cabinetTypes = useCabinetTypes();
  const [tab, setTab] = useState("basic");
  const [values, setValues] = useState<NewUnitTypeInput>(emptyValues());
  const [shortCodeError, setShortCodeError] = useState<string | null>(null);

  const change = useCloseGuard(open, values, "this unit type", onOpenChange);

  useEffect(() => {
    if (!open) return;
    setValues(
      item
        ? {
            name: item.name,
            shortCode: item.shortCode,
            active: item.active,
            countComponents: item.countComponents !== false,
            categoryId: item.categoryId ?? "",
            brandId: item.brandId,
            description: item.description,
            cabinetTypeLinks: item.cabinetTypeLinks,
            components: item.components,
            externalFinishes: item.externalFinishes,
            otherPanels: item.otherPanels,
            hardware: item.hardware,
          }
        : emptyValues()
    );
    setShortCodeError(null);
    setTab("basic");
  }, [open, item]);

  const complete = values.name.trim().length > 0 && values.shortCode.trim().length > 0;

  const submit = () => {
    onSubmit(values);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-7xl">
        <DialogHeader>
          <DialogTitle>{srNo ? <><span className="font-[family-name:var(--font-manrope)]">{String(srNo).padStart(3, "0")}</span> - </> : ""}{isEdit ? `Edit Unit Type (${values.name || item?.name || ""})` : "Add Unit Type"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Update this unit type." : "Define a new unit type, its components, external finish, and hardware."}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
          <TabsList className="flex-wrap">
            <TabsTrigger value="basic">Basic Info</TabsTrigger>
            <TabsTrigger value="components">Components (<span className="font-number">{values.components.length}</span>)</TabsTrigger>
            <TabsTrigger value="external-finish">External Finish (<span className="font-number">{values.externalFinishes.length}</span>)</TabsTrigger>
            <TabsTrigger value="other-panel">Other Panel (<span className="font-number">{values.otherPanels.length}</span>)</TabsTrigger>
            <TabsTrigger value="hardware">Hardware (<span className="font-number">{values.hardware.length}</span>)</TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="flex flex-col gap-4 pt-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ut-name">Name *</Label>
                <Input
                  id="ut-name"
                  placeholder="e.g. Base Unit With 3 Tandem Drawers"
                  value={values.name}
                  onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ut-code">Short Code *</Label>
                <Input
                  id="ut-code"
                  placeholder="e.g. BU3TBL-CLPT"
                  value={values.shortCode}
                  onChange={(e) => {
                    setValues((v) => ({ ...v, shortCode: e.target.value }));
                    setShortCodeError(null);
                  }}
                />
                {shortCodeError && <span className="text-xs font-body text-error">{shortCodeError}</span>}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>Category</Label>
                <MaterialReferenceSelect
                  category="unit-category"
                  value={values.categoryId ?? ""}
                  onChange={(id) => setValues((v) => ({ ...v, categoryId: id }))}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Brand</Label>
                <MaterialReferenceSelect
                  category="brand"
                  value={values.brandId}
                  onChange={(id) => setValues((v) => ({ ...v, brandId: id }))}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ut-status">Status</Label>
              <SelectField
                id="ut-status"
                value={values.active ? "active" : "inactive"}
                onChange={(e) => setValues((v) => ({ ...v, active: e.target.value === "active" }))}
                className="w-full max-w-xs rounded-lg border border-grey-100 bg-card px-3 py-2 text-sm font-body text-grey-900 outline-none focus:border-primary"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </SelectField>
            </div>

          </TabsContent>

          <UnitTypeLinesTabs lines={values} onChange={(patch) => setValues((v) => ({ ...v, ...patch }))} />
        </Tabs>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => change(false)}>
            Cancel
          </Button>
          <Button {...SAVE_BUTTON} type="button" disabled={!complete} onClick={submit}>
            {isEdit ? "Save Changes" : "Add"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
