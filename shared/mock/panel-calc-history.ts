export type PanelCalcHistoryPanel = {
  id: string;
  label: string;
  width: number;
  height: number;
  thickness: number;
};

export type PanelCalcHistoryEntry = {
  id: string;
  brand: string;
  product: string;
  width: number;
  length: number;
  height: number;
  panels: PanelCalcHistoryPanel[];
  createdAt: string;
};

export const mockPanelCalcHistory: PanelCalcHistoryEntry[] = [];
