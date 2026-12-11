"use client";

import { DndContext, PointerSensor, useSensor, useSensors, closestCenter, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { Plus, PackageSearch } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { FurnitureLineItemRow, FurnitureTable } from "@/components/templates/furniture-line-item-row";
import { UnitTypeComponentsSection } from "@/components/templates/unit-type-components-section";
import { UnitTypeHardwareRow, HardwareTable } from "@/components/templates/unit-type-hardware-row";
import type { FurnitureLineItem, UnitType, UnitTypeHardware } from "@shared/models/unit-type";

export type UnitTypeLines = Pick<UnitType, "cabinetTypeLinks" | "components" | "externalFinishes" | "otherPanels" | "hardware">;

export const emptyUnitTypeLines = (): UnitTypeLines => ({ cabinetTypeLinks: [], components: [], externalFinishes: [], otherPanels: [], hardware: [] });

let lineSeq = 0;
function newLineItem(): FurnitureLineItem {
  lineSeq += 1;
  return {
    id: `utc-new-${Date.now()}-${lineSeq}`,
    widthFormula: "",
    heightFormula: "",
    thicknessId: "",
    rawMaterialTypeId: "",
    internalColourId: "",
    externalColourId: "",
    qty: 1,
  };
}

let hardwareSeq = 0;
function newHardwareLine(): UnitTypeHardware {
  hardwareSeq += 1;
  return { id: `uth-new-${Date.now()}-${hardwareSeq}`, categoryId: "", hardwareItemId: "", qtyFormula: "1" };
}

export function UnitTypeLinesTabs({ lines, onChange }: { lines: UnitTypeLines; onChange: (next: UnitTypeLines) => void }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  function useLineList(key: "externalFinishes" | "otherPanels") {
    const list = lines[key];
    const set = (next: FurnitureLineItem[]) => onChange({ ...lines, [key]: next });
    return {
      list,
      add: () => set([...list, newLineItem()]),
      copy: (item: FurnitureLineItem) => {
        const copy = { ...item, id: newLineItem().id, isCustomized: undefined, sourceLinkId: undefined, isExtra: true };
        set([...list, copy]);
      },
      copyBlank: (item: FurnitureLineItem) => {
        const copy = { ...item, id: newLineItem().id, isCustomized: undefined, sourceLinkId: undefined, isExtra: true, thicknessId: "", rawMaterialTypeId: "", externalColourId: "", internalColourId: "", rateOverride: undefined };
        set([...list, copy]);
      },
      update: (id: string, patch: Partial<FurnitureLineItem>) =>
        set(list.map((c) => (c.id === id ? { ...c, ...patch } : c))),
      remove: (id: string) => set(list.filter((c) => c.id !== id)),
      onDragEnd: (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;
        const oldIndex = list.findIndex((c) => c.id === active.id);
        const newIndex = list.findIndex((c) => c.id === over.id);
        if (oldIndex === -1 || newIndex === -1) return;
        set(arrayMove(list, oldIndex, newIndex));
      },
    };
  }

  const externalFinishes = useLineList("externalFinishes");
  const otherPanels = useLineList("otherPanels");

  const hardware = lines.hardware;
  const setHardware = (next: UnitTypeHardware[]) => onChange({ ...lines, hardware: next });
  const updateHardware = (id: string, patch: Partial<UnitTypeHardware>) =>
    setHardware(hardware.map((h) => (h.id === id ? { ...h, ...patch } : h)));
  const removeHardware = (id: string) => setHardware(hardware.filter((h) => h.id !== id));
  const hardwareDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = hardware.findIndex((h) => h.id === active.id);
    const newIndex = hardware.findIndex((h) => h.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    setHardware(arrayMove(hardware, oldIndex, newIndex));
  };

  return (
    <>
      <TabsContent value="components" className="pt-4">
        <UnitTypeComponentsSection
          cabinetTypeLinks={lines.cabinetTypeLinks}
          components={lines.components}
          onCabinetTypeLinksChange={(links) => onChange({ ...lines, cabinetTypeLinks: links })}
          onComponentsChange={(items) => onChange({ ...lines, components: items })}
        />
      </TabsContent>

      <TabsContent value="external-finish" className="flex flex-col gap-3 pt-4">
        <div className="flex items-center justify-end">
          <Button type="button" size="sm" variant="outline" onClick={() => externalFinishes.add()}>
            <Plus className="h-4 w-4" />
            Add External Finish
          </Button>
        </div>
        {externalFinishes.list.length === 0 ? (
          <EmptyState icon={PackageSearch} message={'No external finishes added. Click "Add External Finish" to add default finishes.'} />
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={externalFinishes.onDragEnd}>
            <SortableContext items={externalFinishes.list.map((c) => c.id)} strategy={verticalListSortingStrategy}>
              <FurnitureTable showComponentName nameLabel="External Finish">
                {externalFinishes.list.map((c) => (
                  <FurnitureLineItemRow
                    key={c.id}
                    table
                    value={c}
                    label="External Finish"
                    showComponentName
                    rateReadOnly
                    onChange={(patch) => externalFinishes.update(c.id, patch)}
                    onRemove={() => externalFinishes.remove(c.id)}
                    onCopy={() => externalFinishes.copy(c)}
                    onCopyBlank={() => externalFinishes.copyBlank(c)}
                  />
                ))}
              </FurnitureTable>
            </SortableContext>
          </DndContext>
        )}
      </TabsContent>

      <TabsContent value="other-panel" className="flex flex-col gap-3 pt-4">
        <div className="flex items-center justify-end">
          <Button type="button" size="sm" variant="outline" onClick={() => otherPanels.add()}>
            <Plus className="h-4 w-4" />
            Add Panel
          </Button>
        </div>
        {otherPanels.list.length === 0 ? (
          <EmptyState icon={PackageSearch} message={'No other panels added. Click "Add Panel" to add default panels.'} />
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={otherPanels.onDragEnd}>
            <SortableContext items={otherPanels.list.map((c) => c.id)} strategy={verticalListSortingStrategy}>
              <FurnitureTable showComponentName showLevelType nameLabel="Other Panel">
                {otherPanels.list.map((c) => (
                  <FurnitureLineItemRow
                    key={c.id}
                    table
                    value={c}
                    label="Other Panel"
                    showComponentName
                    showLevelType
                    rateReadOnly
                    onChange={(patch) => otherPanels.update(c.id, patch)}
                    onRemove={() => otherPanels.remove(c.id)}
                    onCopy={() => otherPanels.copy(c)}
                  />
                ))}
              </FurnitureTable>
            </SortableContext>
          </DndContext>
        )}
      </TabsContent>

      <TabsContent value="hardware" className="flex flex-col gap-3 pt-4">
        <div className="flex items-center justify-end">
          <Button type="button" size="sm" variant="outline" onClick={() => setHardware([...hardware, newHardwareLine()])}>
            <Plus className="h-4 w-4" />
            Add Hardware
          </Button>
        </div>
        {hardware.length === 0 ? (
          <EmptyState icon={PackageSearch} message={'No hardware added. Click "Add Hardware" to add default hardware.'} />
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={hardwareDragEnd}>
            <SortableContext items={hardware.map((h) => h.id)} strategy={verticalListSortingStrategy}>
              <HardwareTable>
                {hardware.map((h) => (
                  <UnitTypeHardwareRow
                    key={h.id}
                    table
                    value={h}
                    rateReadOnly
                    onChange={(patch) => updateHardware(h.id, patch)}
                    onRemove={() => removeHardware(h.id)}
                    onCopy={() => {
                      const copy = { ...h, id: newHardwareLine().id };
                      setHardware([...hardware, copy]);
                    }}
                  />
                ))}
              </HardwareTable>
            </SortableContext>
          </DndContext>
        )}
      </TabsContent>
    </>
  );
}
