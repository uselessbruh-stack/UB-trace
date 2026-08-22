import { Equation } from '../types/equation';
import { Viewport } from '../types/graph';

interface ShareableState {
  equations: Array<{
    raw: string;
    color: string;
    speed: number;
    thickness: number;
    visible: boolean;
  }>;
  viewport: Viewport;
}

/**
 * Encode the current graph state into a URL-safe string.
 */
export function encodeShareState(equations: Equation[], viewport: Viewport): string {
  const state: ShareableState = {
    equations: equations.map(eq => ({
      raw: eq.rawInput,
      color: eq.metadata.color,
      speed: eq.metadata.speed,
      thickness: eq.metadata.thickness,
      visible: eq.visible,
    })),
    viewport,
  };

  const json = JSON.stringify(state);
  return btoa(encodeURIComponent(json));
}

/**
 * Decode a URL-safe string back into graph state.
 */
export function decodeShareState(encoded: string): ShareableState | null {
  try {
    const json = decodeURIComponent(atob(encoded));
    const state = JSON.parse(json) as ShareableState;

    if (!state.equations || !Array.isArray(state.equations)) return null;
    if (!state.viewport) return null;

    return state;
  } catch {
    return null;
  }
}

/**
 * Generate a shareable URL for the current state.
 */
export function generateShareUrl(equations: Equation[], viewport: Viewport): string {
  const encoded = encodeShareState(equations, viewport);
  const url = new URL(window.location.href);
  url.searchParams.set('data', encoded);
  return url.toString();
}

/**
 * Read shared state from current URL, if any.
 */
export function readShareFromUrl(): ShareableState | null {
  const params = new URLSearchParams(window.location.search);
  const data = params.get('data');
  if (!data) return null;
  return decodeShareState(data);
}
