"use client";

import { createContext, useContext } from "react";
import type { MaterialCategoryKey } from "@shared/mock/material-spec";

export const PoLibraryContext = createContext<"purchase" | "proforma">("purchase");

export const libKey = (lib: "purchase" | "proforma", key: MaterialCategoryKey): MaterialCategoryKey =>
  lib === "proforma" ? (key.replace(/^purchase-/, "proforma-") as MaterialCategoryKey) : key;

export const useLibKey = (key: MaterialCategoryKey) => libKey(useContext(PoLibraryContext), key);
