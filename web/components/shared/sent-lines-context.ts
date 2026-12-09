"use client";

import { createContext, useContext } from "react";

export const SentLinesContext = createContext<Map<string, string> | null>(null);
export const useSentPo = (lineId: string) => useContext(SentLinesContext)?.get(lineId);
