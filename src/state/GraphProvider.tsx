import React, { useReducer } from 'react';
import { GraphContext, initialState, reducer } from './graphStore';
import type { GraphState } from './graphStore';

export function GraphProvider({ children, initial }: { children: React.ReactNode; initial?: Partial<GraphState> }) {
  const [state, dispatch] = useReducer(reducer, { ...initialState, ...initial });
  return (
    <GraphContext.Provider value={{ state, dispatch }}>
      {children}
    </GraphContext.Provider>
  );
}
