export interface Viewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export interface GridConfig {
  visible: boolean;
  spacing: number; // auto-computed
}

export interface AxesConfig {
  visible: boolean;
  showLabels: boolean;
}

export interface GraphSettings {
  viewport: Viewport;
  grid: GridConfig;
  axes: AxesConfig;
  backgroundColor: string;
  gridColor: string;
  axesColor: string;
  labelColor: string;
}

export const DEFAULT_VIEWPORT: Viewport = {
  xMin: -10,
  xMax: 10,
  yMin: -6,
  yMax: 6,
};

export const DEFAULT_GRAPH_SETTINGS: GraphSettings = {
  viewport: { ...DEFAULT_VIEWPORT },
  grid: { visible: true, spacing: 1 },
  axes: { visible: true, showLabels: true },
  backgroundColor: '#1a1a1a',
  gridColor: '#2a2a2a',
  axesColor: '#555555',
  labelColor: '#777777',
};
