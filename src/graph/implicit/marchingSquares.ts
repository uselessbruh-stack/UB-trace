/**
 * Marching Squares algorithm for implicit equation rendering.
 *
 * Given F(x,y), finds the zero contour F(x,y) = 0 over a 2D grid.
 * Returns line segments in mathematical coordinates.
 */

import { EvalFunction } from 'mathjs';

// ── Types ──────────────────────────────────────────────────────

export interface ContourSegment {
  x1: number; y1: number;
  x2: number; y2: number;
}

/** A chain of connected points forming a contour path */
export interface ContourChain {
  points: { x: number; y: number }[];
}

export interface ContourResult {
  chains: ContourChain[];
  totalPoints: number;
}

// ── Safe evaluation ────────────────────────────────────────────

function safeEvalXY(compiled: EvalFunction, x: number, y: number): number {
  try {
    const result = compiled.evaluate({ x, y });
    if (typeof result === 'number') {
      return Number.isFinite(result) ? result : NaN;
    }
    const num = Number(result);
    return Number.isFinite(num) ? num : NaN;
  } catch {
    return NaN;
  }
}

// ── Grid evaluation ────────────────────────────────────────────

/**
 * Evaluates F(x,y) on a rectangular grid.
 * Returns a 2D array: grid[row][col] = F(x, y)
 * where row corresponds to y, col corresponds to x.
 */
function evaluateGrid(
  compiled: EvalFunction,
  xMin: number, xMax: number,
  yMin: number, yMax: number,
  cols: number, rows: number,
): Float64Array[] {
  const grid: Float64Array[] = [];
  const dx = (xMax - xMin) / (cols - 1);
  const dy = (yMax - yMin) / (rows - 1);

  for (let j = 0; j < rows; j++) {
    const row = new Float64Array(cols);
    const y = yMin + j * dy;
    for (let i = 0; i < cols; i++) {
      const x = xMin + i * dx;
      row[i] = safeEvalXY(compiled, x, y);
    }
    grid.push(row);
  }

  return grid;
}

// ── Marching Squares ───────────────────────────────────────────

/**
 * Linear interpolation of the zero crossing between two values.
 * Returns fraction t in [0,1] where the zero crossing occurs.
 */
function lerp(v1: number, v2: number): number {
  if (Math.abs(v2 - v1) < 1e-15) return 0.5;
  return -v1 / (v2 - v1);
}

/**
 * Runs Marching Squares on the evaluated grid.
 * Returns raw line segments in mathematical coordinates.
 */
function marchingSquares(
  grid: Float64Array[],
  xMin: number, xMax: number,
  yMin: number, yMax: number,
  cols: number, rows: number,
): ContourSegment[] {
  const segments: ContourSegment[] = [];
  const dx = (xMax - xMin) / (cols - 1);
  const dy = (yMax - yMin) / (rows - 1);

  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      // Cell corners (bottom-left origin):
      //   v3 --- v2     (top-left, top-right)
      //   |       |
      //   v0 --- v1     (bottom-left, bottom-right)
      const v0 = grid[j][i];       // bottom-left
      const v1 = grid[j][i + 1];   // bottom-right
      const v2 = grid[j + 1][i + 1]; // top-right
      const v3 = grid[j + 1][i];   // top-left

      // Skip if any corner is NaN (invalid domain)
      if (isNaN(v0) || isNaN(v1) || isNaN(v2) || isNaN(v3)) continue;

      // Classify each corner: 1 if >= 0, 0 if < 0
      const b0 = v0 >= 0 ? 1 : 0;
      const b1 = v1 >= 0 ? 1 : 0;
      const b2 = v2 >= 0 ? 1 : 0;
      const b3 = v3 >= 0 ? 1 : 0;

      const caseIndex = b0 | (b1 << 1) | (b2 << 2) | (b3 << 3);

      // Cases 0 and 15: all same sign → no contour
      if (caseIndex === 0 || caseIndex === 15) continue;

      // Cell position in math coords
      const x0 = xMin + i * dx;
      const y0 = yMin + j * dy;
      const x1 = x0 + dx;
      const y1 = y0 + dy;

      // Edge interpolation points:
      // Bottom edge (v0 → v1): between (x0,y0) and (x1,y0)
      const tBottom = lerp(v0, v1);
      const bx = x0 + tBottom * dx;
      const by = y0;

      // Right edge (v1 → v2): between (x1,y0) and (x1,y1)
      const tRight = lerp(v1, v2);
      const rx = x1;
      const ry = y0 + tRight * dy;

      // Top edge (v3 → v2): between (x0,y1) and (x1,y1)
      const tTop = lerp(v3, v2);
      const tx = x0 + tTop * dx;
      const ty = y1;

      // Left edge (v0 → v3): between (x0,y0) and (x0,y1)
      const tLeft = lerp(v0, v3);
      const lx = x0;
      const ly = y0 + tLeft * dy;

      // Generate segments based on the 16 marching squares cases
      switch (caseIndex) {
        case 1:  // 0001 — bottom-left inside
        case 14: // 1110 — complement
          segments.push({ x1: bx, y1: by, x2: lx, y2: ly });
          break;

        case 2:  // 0010 — bottom-right inside
        case 13: // 1101
          segments.push({ x1: bx, y1: by, x2: rx, y2: ry });
          break;

        case 3:  // 0011 — bottom edge inside
        case 12: // 1100
          segments.push({ x1: lx, y1: ly, x2: rx, y2: ry });
          break;

        case 4:  // 0100 — top-right inside
        case 11: // 1011
          segments.push({ x1: rx, y1: ry, x2: tx, y2: ty });
          break;

        case 5: { // 0101 — saddle: bottom-left and top-right inside
          // Resolve ambiguity using center value
          const center = (v0 + v1 + v2 + v3) / 4;
          if (center >= 0) {
            segments.push({ x1: bx, y1: by, x2: rx, y2: ry });
            segments.push({ x1: lx, y1: ly, x2: tx, y2: ty });
          } else {
            segments.push({ x1: bx, y1: by, x2: lx, y2: ly });
            segments.push({ x1: rx, y1: ry, x2: tx, y2: ty });
          }
          break;
        }

        case 6:  // 0110 — right edge inside
        case 9:  // 1001
          segments.push({ x1: bx, y1: by, x2: tx, y2: ty });
          break;

        case 7:  // 0111 — only top-left outside
        case 8:  // 1000
          segments.push({ x1: lx, y1: ly, x2: tx, y2: ty });
          break;

        case 10: { // 1010 — saddle: bottom-right and top-left inside
          const center = (v0 + v1 + v2 + v3) / 4;
          if (center >= 0) {
            segments.push({ x1: bx, y1: by, x2: lx, y2: ly });
            segments.push({ x1: rx, y1: ry, x2: tx, y2: ty });
          } else {
            segments.push({ x1: bx, y1: by, x2: rx, y2: ry });
            segments.push({ x1: lx, y1: ly, x2: tx, y2: ty });
          }
          break;
        }

        default:
          break;
      }
    }
  }

  return segments;
}

// ── Segment chaining ───────────────────────────────────────────

/**
 * Connects raw line segments into ordered chains.
 * Segments that share endpoints (within tolerance) are joined.
 */
function buildChains(segments: ContourSegment[], tolerance: number): ContourChain[] {
  if (segments.length === 0) return [];

  // Index endpoints for fast lookup
  const eps = tolerance;

  // Round to grid for spatial hashing
  const keyOf = (x: number, y: number): string => {
    const gx = Math.round(x / eps);
    const gy = Math.round(y / eps);
    return `${gx},${gy}`;
  };

  interface ChainNode {
    chain: { x: number; y: number }[];
    headKey: string;
    tailKey: string;
  }

  const chains: ChainNode[] = [];
  const headMap = new Map<string, number>(); // key → chain index
  const tailMap = new Map<string, number>(); // key → chain index

  for (const seg of segments) {
    const p1 = { x: seg.x1, y: seg.y1 };
    const p2 = { x: seg.x2, y: seg.y2 };
    const k1 = keyOf(p1.x, p1.y);
    const k2 = keyOf(p2.x, p2.y);

    const tailIdx = tailMap.get(k1);
    const headIdx = headMap.get(k2);

    if (tailIdx !== undefined && headIdx !== undefined && tailIdx !== headIdx) {
      // Connect two chains: chain[tailIdx].tail → p1...p2 → chain[headIdx].head
      const tc = chains[tailIdx];
      const hc = chains[headIdx];

      tc.chain.push(p2);
      // Append the head chain
      for (const pt of hc.chain.slice(1)) {
        tc.chain.push(pt);
      }
      tc.tailKey = hc.tailKey;

      // Update maps
      tailMap.delete(k1);
      headMap.delete(k2);
      tailMap.set(tc.tailKey, tailIdx);

      // Invalidate the absorbed chain
      hc.chain = [];
      headMap.delete(hc.headKey);
      tailMap.delete(hc.tailKey);
    } else if (tailIdx !== undefined) {
      // Append to tail
      const tc = chains[tailIdx];
      tailMap.delete(tc.tailKey);
      tc.chain.push(p2);
      tc.tailKey = k2;
      tailMap.set(k2, tailIdx);
    } else if (headIdx !== undefined) {
      // Prepend to head
      const hc = chains[headIdx];
      headMap.delete(hc.headKey);
      hc.chain.unshift(p1);
      hc.headKey = k1;
      headMap.set(k1, headIdx);
    } else {
      // New chain
      const idx = chains.length;
      const node: ChainNode = {
        chain: [p1, p2],
        headKey: k1,
        tailKey: k2,
      };
      chains.push(node);
      headMap.set(k1, idx);
      tailMap.set(k2, idx);
    }
  }

  return chains
    .filter(c => c.chain.length >= 2)
    .map(c => ({ points: c.chain }));
}

// ── Public API ─────────────────────────────────────────────────

/**
 * Generates the zero contour of F(x,y) = 0 over the given viewport.
 *
 * @param compiled  Compiled math.js expression with variables x, y
 * @param xMin/xMax Viewport x bounds
 * @param yMin/yMax Viewport y bounds
 * @param resolution Grid resolution (default 200)
 * @returns ContourResult with connected chains and total point count
 */
export function generateImplicitContour(
  compiled: EvalFunction,
  xMin: number, xMax: number,
  yMin: number, yMax: number,
  resolution: number = 200,
): ContourResult {
  const cols = resolution;
  const rows = resolution;

  // Evaluate grid
  const grid = evaluateGrid(compiled, xMin, xMax, yMin, yMax, cols, rows);

  // Run marching squares
  const segments = marchingSquares(grid, xMin, xMax, yMin, yMax, cols, rows);

  // Chain segments into connected contour paths
  const dx = (xMax - xMin) / (cols - 1);
  const dy = (yMax - yMin) / (rows - 1);
  const tolerance = Math.max(dx, dy) * 0.6;
  const chains = buildChains(segments, tolerance);

  let totalPoints = 0;
  for (const chain of chains) {
    totalPoints += chain.points.length;
  }

  return { chains, totalPoints };
}
