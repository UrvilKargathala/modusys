"use client";

import { materialSpecStore, useMaterialItems } from "@/lib/store/material-spec-store";

type ColourList = "internal-colour" | "external-colour";

export function useFinishColours() {
  const finishes = useMaterialItems("finish-material");
  const internal = useMaterialItems("internal-colour");
  const external = useMaterialItems("external-colour");
  const nameOfColour = (list: ColourList, colourId: string) => (list === "internal-colour" ? internal : external).find((m) => m.id === colourId)?.name ?? "";
  const finishIdOf = (list: ColourList, colourId: string) => {
    const n = nameOfColour(list, colourId).trim().toLowerCase();
    return n ? finishes.find((f) => f.name.trim().toLowerCase() === n)?.id ?? "" : "";
  };
  const colourIdFor = (list: ColourList, finishId: string) => {
    const name = finishes.find((f) => f.id === finishId)?.name.trim() ?? "";
    if (!name) return "";
    const hit = materialSpecStore.getSnapshot().find((m) => m.category === list && !m.deleted && m.name.trim().toLowerCase() === name.toLowerCase());
    return hit ? hit.id : materialSpecStore.createItem({ category: list, name, description: "" }).id;
  };
  return { nameOfColour, finishIdOf, colourIdFor };
}
