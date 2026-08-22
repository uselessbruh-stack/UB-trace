import { EvalFunction } from 'mathjs';
import { safeEvaluate, safeEvaluateT } from '../parser/equationParser';

export interface SamplePoint {
  x: number;
  y: number;
  valid: boolean;
}

// ── Cartesian sampling ─────────────────────────────────────────

/**
 * Samples a compiled Cartesian equation at evenly-spaced x values.
 * Marks points as invalid if they produce NaN, Infinity, or complex results.
 */
export function sampleEquation(
  compiled: EvalFunction,
  xMin: number,
  xMax: number,
  numSamples: number = 1000,
): SamplePoint[] {
  const points: SamplePoint[] = [];
  const step = (xMax - xMin) / (numSamples - 1);

  for (let i = 0; i < numSamples; i++) {
    const x = xMin + i * step;
    const y = safeEvaluate(compiled, x);

    // A point is valid only if y is a plain finite number.
    // Complex results come back as NaN from safeEvaluate.
    const valid = Number.isFinite(y);
    points.push({ x, y: valid ? y : NaN, valid });
  }

  return points;
}

// ── Parametric sampling ────────────────────────────────────────

/**
 * Samples a compiled parametric equation pair x(t), y(t)
 * at evenly-spaced t values over [tMin, tMax].
 */
export function sampleParametric(
  compiledX: EvalFunction,
  compiledY: EvalFunction,
  tMin: number,
  tMax: number,
  numSamples: number = 1000,
): SamplePoint[] {
  const points: SamplePoint[] = [];
  const step = (tMax - tMin) / (numSamples - 1);

  for (let i = 0; i < numSamples; i++) {
    const t = tMin + i * step;
    const x = safeEvaluateT(compiledX, t);
    const y = safeEvaluateT(compiledY, t);

    const valid = Number.isFinite(x) && Number.isFinite(y);

    points.push({
      x: valid ? x : NaN,
      y: valid ? y : NaN,
      valid,
    });
  }

  return points;
}

// ── Polar sampling ─────────────────────────────────────────────

/**
 * Samples a compiled polar equation r(t) at evenly-spaced t (angle) values.
 * Converts each (r, t) to Cartesian (x, y) for rendering.
 */
export function samplePolar(
  compiled: EvalFunction,
  tMin: number,
  tMax: number,
  numSamples: number = 1000,
): SamplePoint[] {
  const points: SamplePoint[] = [];
  const step = (tMax - tMin) / (numSamples - 1);

  for (let i = 0; i < numSamples; i++) {
    const t = tMin + i * step;
    const r = safeEvaluateT(compiled, t);

    const valid = Number.isFinite(r);

    if (valid) {
      const x = r * Math.cos(t);
      const y = r * Math.sin(t);
      points.push({ x, y, valid: true });
    } else {
      points.push({ x: NaN, y: NaN, valid: false });
    }
  }

  return points;
}

// ── Segmenting ─────────────────────────────────────────────────

/**
 * Splits a flat array of sample points into segments of consecutive valid
 * points. A new segment is started whenever:
 *
 *   1. A point is marked `valid === false` (domain break / NaN).
 *   2. The y-jump between two consecutive valid Cartesian samples exceeds
 *      a threshold derived from the visible viewport height, catching
 *      vertical asymptotes in tan(x), 1/x, etc.
 *   3. For parametric curves the Euclidean distance jump is checked instead.
 *
 * @param viewportHeight - The height of the visible viewport in math units.
 *        Used to set the Cartesian jump threshold. If 0 or omitted, a
 *        sensible default is used.
 */
export function segmentPoints(
  points: SamplePoint[],
  viewportHeight: number = 20,
  isParametric: boolean = false,
): SamplePoint[][] {
  const segments: SamplePoint[][] = [];
  let current: SamplePoint[] = [];

  // For Cartesian: break if the y-jump exceeds half the viewport height.
  // This catches tan(x) asymptotes, 1/x discontinuities, etc.
  const cartesianMaxDy = Math.max(viewportHeight * 0.5, 2);

  // For parametric: break on huge Euclidean jumps (relative to viewport)
  const parametricMaxDist = Math.max(viewportHeight * 2, 20);

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];

    if (!pt.valid) {
      // Hard break — domain gap
      if (current.length > 0) {
        segments.push(current);
        current = [];
      }
      continue;
    }

    if (current.length > 0) {
      const prev = current[current.length - 1];

      if (isParametric) {
        const dx = pt.x - prev.x;
        const dy = pt.y - prev.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > parametricMaxDist) {
          segments.push(current);
          current = [];
        }
      } else {
        // Cartesian: detect vertical jumps / asymptotes
        const dy = Math.abs(pt.y - prev.y);
        if (dy > cartesianMaxDy) {
          segments.push(current);
          current = [];
        }
      }
    }

    current.push(pt);
  }

  if (current.length > 0) {
    segments.push(current);
  }

  return segments;
}
