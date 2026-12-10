"use client";

import { createContext, type ComponentType } from "react";
import type { FurnitureLineItem } from "@shared/models/unit-type";

export const PanelCalculatorContext = createContext<ComponentType<{ onAdd: (lines: FurnitureLineItem[]) => void }> | null>(null);

export const PANEL_CALCULATOR_ROWS_KEY = "modusys.panel-calculator.rows";
