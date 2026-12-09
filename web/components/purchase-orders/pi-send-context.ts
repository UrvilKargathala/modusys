"use client";

import { createContext } from "react";

export type PiSend = {
  sent: Map<string, string>;
  picked: Set<string>;
  pick: (keys: string[], on: boolean) => void;
  filter: "all" | "pending" | "sent";
  takeOff?: (key: string) => void;
};
export const PiSendContext = createContext<PiSend | null>(null);
