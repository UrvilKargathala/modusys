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

export type PanelFormula = {
  id: string;
  label: string;
  widthFormula: string;
  heightFormula: string;
  thickness: number;
  qty?: number;
};

export type PanelCalcSpec = {
  id: string;
  brand: string;
  product: string;
  length: number;
  height: number;
  description: string;
  panels: PanelFormula[];
  createdAt: string;
};
