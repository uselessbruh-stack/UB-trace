export interface EquationMetadata {
  color: string;
  speed: number;    // 1–100
  thickness: number; // 1–10
}

export interface Equation {
  id: string;
  rawInput: string;        // what the user has typed
  plottedInput: string;    // what is actually rendered (set on PLOT)
  metadata: EquationMetadata;
  visible: boolean;
  error: string | null;
  animationProgress: number;  // 0–1
  isAnimating: boolean;
}

export const DEFAULT_COLORS = [
  '#e06c50', '#e0a850', '#c8c860', '#50b870',
  '#50a0b8', '#b0b0b0', '#d080a0', '#a080d0',
];

export const DEFAULT_METADATA: EquationMetadata = {
  color: '#e06c50',
  speed: 50,
  thickness: 2,
};

export function createEquation(id: string, rawInput: string = '', colorIndex: number = 0): Equation {
  return {
    id,
    rawInput,
    plottedInput: '',
    metadata: {
      ...DEFAULT_METADATA,
      color: DEFAULT_COLORS[colorIndex % DEFAULT_COLORS.length],
    },
    visible: true,
    error: null,
    animationProgress: 0,
    isAnimating: false,
  };
}
