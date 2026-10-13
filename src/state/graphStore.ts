import React, { createContext, useContext, useReducer } from 'react';
import { Equation, createEquation, DEFAULT_COLORS, EquationMetadata } from '../types/equation';
import { Viewport, GraphSettings, DEFAULT_GRAPH_SETTINGS, DEFAULT_VIEWPORT } from '../types/graph';

// ── State ──────────────────────────────────────────────────────
export interface GraphState {
  equations: Equation[];
  settings: GraphSettings;
  globalAnimating: boolean;
  globalPaused: boolean;
  mouseCoords: { x: number; y: number } | null;
  focusedEquationId: string | null;
}

const initialState: GraphState = {
  equations: [createEquation('eq-0', '', 0)],
  settings: { ...DEFAULT_GRAPH_SETTINGS },
  globalAnimating: false,
  globalPaused: false,
  mouseCoords: null,
  focusedEquationId: 'eq-0',
};

// ── Actions ────────────────────────────────────────────────────
type Action =
  | { type: 'SET_EQUATION_INPUT'; id: string; rawInput: string }
  | { type: 'SET_EQUATION_ERROR'; id: string; error: string | null }
  | { type: 'SET_EQUATION_COLOR'; id: string; color: string }
  | { type: 'SET_EQUATION_VISIBLE'; id: string; visible: boolean }
  | { type: 'SET_EQUATION_PROGRESS'; id: string; progress: number; isAnimating: boolean }
  | { type: 'PLOT_EQUATION'; id: string }
  | { type: 'ADD_EQUATION' }
  | { type: 'REMOVE_EQUATION'; id: string }
  | { type: 'SET_VIEWPORT'; viewport: Viewport }
  | { type: 'RESET_VIEWPORT' }
  | { type: 'RESET_GRAPH' }
  | { type: 'TOGGLE_GRID' }
  | { type: 'TOGGLE_AXES' }
  | { type: 'TOGGLE_LABELS' }
  | { type: 'SET_GLOBAL_ANIMATING'; animating: boolean }
  | { type: 'SET_GLOBAL_PAUSED'; paused: boolean }
  | { type: 'SET_MOUSE_COORDS'; coords: { x: number; y: number } | null }
  | { type: 'SET_FOCUSED_EQUATION'; id: string | null }
  | { type: 'LOAD_EQUATIONS'; equations: Equation[] }
  | { type: 'SET_ALL_PROGRESS'; progress: number; isAnimating: boolean };

let nextEqId = 1;

function reducer(state: GraphState, action: Action): GraphState {
  switch (action.type) {
    case 'SET_EQUATION_INPUT':
      return {
        ...state,
        equations: state.equations.map(eq =>
          eq.id === action.id ? { ...eq, rawInput: action.rawInput } : eq
        ),
      };

    case 'SET_EQUATION_ERROR':
      return {
        ...state,
        equations: state.equations.map(eq =>
          eq.id === action.id ? { ...eq, error: action.error } : eq
        ),
      };

    case 'SET_EQUATION_COLOR':
      return {
        ...state,
        equations: state.equations.map(eq =>
          eq.id === action.id
            ? { ...eq, metadata: { ...eq.metadata, color: action.color } }
            : eq
        ),
      };

    case 'SET_EQUATION_VISIBLE':
      return {
        ...state,
        equations: state.equations.map(eq =>
          eq.id === action.id ? { ...eq, visible: action.visible } : eq
        ),
      };

    case 'SET_EQUATION_PROGRESS':
      return {
        ...state,
        equations: state.equations.map(eq =>
          eq.id === action.id
            ? { ...eq, animationProgress: action.progress, isAnimating: action.isAnimating }
            : eq
        ),
      };

    case 'PLOT_EQUATION':
      return {
        ...state,
        equations: state.equations.map(eq =>
          eq.id === action.id ? { ...eq, plottedInput: eq.rawInput } : eq
        ),
      };

    case 'ADD_EQUATION': {
      const id = `eq-${nextEqId++}`;
      const colorIdx = state.equations.length % DEFAULT_COLORS.length;
      return {
        ...state,
        equations: [...state.equations, createEquation(id, '', colorIdx)],
        focusedEquationId: id,
      };
    }

    case 'REMOVE_EQUATION':
      if (state.equations.length <= 1) return state;
      return {
        ...state,
        equations: state.equations.filter(eq => eq.id !== action.id),
        focusedEquationId:
          state.focusedEquationId === action.id
            ? state.equations.find(eq => eq.id !== action.id)?.id ?? null
            : state.focusedEquationId,
      };

    case 'SET_VIEWPORT':
      return { ...state, settings: { ...state.settings, viewport: action.viewport } };

    case 'RESET_VIEWPORT':
      return { ...state, settings: { ...state.settings, viewport: { ...DEFAULT_VIEWPORT } } };

    case 'RESET_GRAPH': {
      const id = `eq-${nextEqId++}`;
      return {
        ...initialState,
        equations: [createEquation(id, '', 0)],
        focusedEquationId: id,
        settings: { ...DEFAULT_GRAPH_SETTINGS },
      };
    }

    case 'TOGGLE_GRID':
      return {
        ...state,
        settings: {
          ...state.settings,
          grid: { ...state.settings.grid, visible: !state.settings.grid.visible },
        },
      };

    case 'TOGGLE_AXES':
      return {
        ...state,
        settings: {
          ...state.settings,
          axes: { ...state.settings.axes, visible: !state.settings.axes.visible },
        },
      };

    case 'TOGGLE_LABELS':
      return {
        ...state,
        settings: {
          ...state.settings,
          axes: { ...state.settings.axes, showLabels: !state.settings.axes.showLabels },
        },
      };

    case 'SET_GLOBAL_ANIMATING':
      return { ...state, globalAnimating: action.animating };

    case 'SET_GLOBAL_PAUSED':
      return { ...state, globalPaused: action.paused };

    case 'SET_MOUSE_COORDS':
      return { ...state, mouseCoords: action.coords };

    case 'SET_FOCUSED_EQUATION':
      return { ...state, focusedEquationId: action.id };

    case 'LOAD_EQUATIONS':
      return { ...state, equations: action.equations };

    case 'SET_ALL_PROGRESS':
      return {
        ...state,
        equations: state.equations.map(eq => ({
          ...eq,
          animationProgress: action.progress,
          isAnimating: action.isAnimating,
        })),
      };

    default:
      return state;
  }
}

// ── Context ────────────────────────────────────────────────────
interface GraphContextValue {
  state: GraphState;
  dispatch: React.Dispatch<Action>;
}

export const GraphContext = createContext<GraphContextValue | null>(null);
export { initialState, reducer };
export type { Action };

export function useGraphStore() {
  const ctx = useContext(GraphContext);
  if (!ctx) throw new Error('useGraphStore must be used within GraphProvider');
  return ctx;
}
