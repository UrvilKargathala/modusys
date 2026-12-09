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

export const mockPanelCalcSpecs: PanelCalcSpec[] = [];
