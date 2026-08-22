import { compile, EvalFunction } from 'mathjs';
import { normalizeUnicode } from './unicodeNormalizer';
import { EquationMetadata, DEFAULT_METADATA } from '../types/equation';

// ── Graph Definition Types ─────────────────────────────────────

export type GraphMode = 'cartesian' | 'parametric' | 'polar' | 'implicit';

export interface CartesianDefinition {
  mode: 'cartesian';
  expression: string;
  compiled: EvalFunction;
  color: string;
  speed: number;
  thickness: number;
}

export interface ParametricDefinition {
  mode: 'parametric';
  xExpression: string;
  yExpression: string;
  compiledX: EvalFunction;
  compiledY: EvalFunction;
  color: string;
  speed: number;
  thickness: number;
  tMin: number;
  tMax: number;
}

export interface PolarDefinition {
  mode: 'polar';
  expression: string;
  compiled: EvalFunction;
  color: string;
  speed: number;
  thickness: number;
  tMin: number;
  tMax: number;
}

export interface ImplicitDefinition {
  mode: 'implicit';
  expression: string;        // LHS of F(x,y)=0
  compiled: EvalFunction;    // compiled against { x, y }
  color: string;
  speed: number;
  thickness: number;
}

export type GraphDefinition = CartesianDefinition | ParametricDefinition | PolarDefinition | ImplicitDefinition;

export interface UnifiedParseResult {
  definitions: GraphDefinition[];
  errors: string[];
}

// ── CSS Color Detection ────────────────────────────────────────

const CSS_COLOR_NAMES = new Set([
  'red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple',
  'white', 'black', 'pink', 'magenta', 'lime', 'teal', 'navy',
  'maroon', 'olive', 'aqua', 'fuchsia', 'silver', 'gray', 'grey',
  'coral', 'salmon', 'tomato', 'gold', 'khaki', 'violet', 'indigo',
  'crimson', 'turquoise', 'chartreuse', 'orchid', 'plum', 'sienna',
  'peru', 'tan', 'wheat', 'ivory', 'beige', 'linen', 'azure',
]);

function isColor(token: string): boolean {
  const t = token.trim().toLowerCase();
  if (CSS_COLOR_NAMES.has(t)) return true;
  return /^#[0-9a-f]{3,8}$/i.test(t);
}

function isNumeric(token: string): boolean {
  return /^\d+$/.test(token.trim());
}

/** Clamp speed to 1–100 */
function clampSpeed(n: number): number {
  return Math.max(1, Math.min(100, Math.round(n)));
}

/** Clamp thickness to 1–10 */
function clampThickness(n: number): number {
  return Math.max(1, Math.min(10, Math.round(n)));
}

// ── Parametric Pattern ─────────────────────────────────────────

const PARAMETRIC_X_RE = /^\s*x\s*\(\s*t\s*\)\s*=/i;
const PARAMETRIC_Y_RE = /^\s*y\s*\(\s*t\s*\)\s*=/i;

// ── Polar Pattern ──────────────────────────────────────────────
// Matches: r=..., r(t)=..., r(theta)=..., r(θ)=...
const POLAR_RE = /^\s*r\s*(?:\(\s*(?:t|theta|θ)\s*\))?\s*=/i;

// ── Metadata Extraction ────────────────────────────────────────

interface ExtractedMeta {
  expression: string;
  color: string | null;
  speed: number | null;
  thickness: number | null;
}

/**
 * Extracts trailing metadata from a single curve definition.
 * Scans from RIGHT to LEFT:
 *   1. Collects up to 2 consecutive numeric tokens (thickness, then speed)
 *   2. Then checks for a color token
 *   3. Everything remaining is the expression
 *
 * Syntax: expression, [color], [speed], [thickness]
 *
 * "y=sin(x),red,50,3"
 *   → expression: "y=sin(x)", color: "red", speed: 50, thickness: 3
 *
 * "x(t)=cos(t);y(t)=sin(t),cyan,80,2"
 *   → expression: "x(t)=cos(t);y(t)=sin(t)", color: "cyan", speed: 80, thickness: 2
 */
function extractMetadata(raw: string): ExtractedMeta {
  const parts = raw.split(',');
  let color: string | null = null;
  let speed: number | null = null;
  let thickness: number | null = null;

  let metaCount = 0;
  let i = parts.length - 1;

  // Phase 1: collect numeric tokens from the right (thickness first, then speed)
  const numbers: number[] = [];
  while (i >= 1 && numbers.length < 2) {
    const token = parts[i].trim();
    if (isNumeric(token)) {
      numbers.unshift(parseInt(token, 10)); // prepend to maintain left-to-right order
      metaCount++;
      i--;
    } else {
      break;
    }
  }

  // Assign speed and thickness from collected numbers
  if (numbers.length === 2) {
    speed = clampSpeed(numbers[0]);
    thickness = clampThickness(numbers[1]);
  } else if (numbers.length === 1) {
    // Single number after color (or no color) = speed
    speed = clampSpeed(numbers[0]);
  }

  // Phase 2: check for a color token
  if (i >= 1) {
    const token = parts[i].trim();
    if (isColor(token)) {
      color = token.toLowerCase();
      metaCount++;
    }
  }

  const expressionParts = parts.slice(0, parts.length - metaCount);
  const expression = expressionParts.join(',').trim();

  return { expression, color, speed, thickness };
}

/**
 * Reconstruct a rawInput string with updated speed and thickness values.
 * Preserves the expression and color, replaces speed/thickness.
 * Handles multi-curve inputs (|) by updating all segments.
 */
export function updateInputMetadata(
  rawInput: string,
  newSpeed: number,
  newThickness: number,
): string {
  const segments = rawInput.split('|');
  const updated = segments.map(seg => {
    const trimmed = seg.trim();
    if (!trimmed) return seg;
    const meta = extractMetadata(trimmed);
    let result = meta.expression;
    if (meta.color) result += `,${meta.color}`;
    result += `,${clampSpeed(newSpeed)},${clampThickness(newThickness)}`;
    return result;
  });
  return updated.join(' | ');
}

/**
 * Parse the current speed and thickness from a rawInput string.
 * Returns the values from the first curve definition.
 */
export function readInputMetadata(
  rawInput: string,
  defaults: EquationMetadata,
): { speed: number; thickness: number } {
  if (!rawInput.trim()) return { speed: defaults.speed, thickness: defaults.thickness };
  const firstSeg = rawInput.split('|')[0];
  const meta = extractMetadata(firstSeg.trim());
  return {
    speed: meta.speed ?? defaults.speed,
    thickness: meta.thickness ?? defaults.thickness,
  };
}

// ── Single Definition Parser ───────────────────────────────────

interface SingleParseResult {
  definition: GraphDefinition | null;
  error: string | null;
}

function parseSingleDefinition(
  raw: string,
  defaults: EquationMetadata,
): SingleParseResult {
  const trimmed = raw.trim();
  if (!trimmed) return { definition: null, error: null };

  // Extract metadata from the end
  const meta = extractMetadata(trimmed);
  const color = meta.color ?? defaults.color;
  const speed = meta.speed ?? defaults.speed;
  const thickness = meta.thickness ?? defaults.thickness;

  const expr = meta.expression;
  if (!expr) return { definition: null, error: null };

  // Detect parametric: contains x(t)= and ;
  const isParametric = PARAMETRIC_X_RE.test(expr) && expr.includes(';');
  // Also detect y(t)= without x(t)= or x(t)= without y(t)= 
  const hasXt = PARAMETRIC_X_RE.test(expr);
  const hasYt = PARAMETRIC_Y_RE.test(expr);

  if (isParametric) {
    return parseParametric(expr, color, speed, thickness);
  }

  // Check for incomplete parametric input
  if (hasXt && !hasYt) {
    return {
      definition: null,
      error: 'Parametric: missing y(t) component. Use: x(t)=…;y(t)=…',
    };
  }
  if (hasYt && !hasXt) {
    return {
      definition: null,
      error: 'Parametric: missing x(t) component. Use: x(t)=…;y(t)=…',
    };
  }

  // Polar: r=...
  if (POLAR_RE.test(expr)) {
    return parsePolar(expr, color, speed, thickness);
  }

  // Implicit: contains =0 and has both x and y variables
  if (isImplicitEquation(expr)) {
    return parseImplicit(expr, color, speed, thickness);
  }

  // Cartesian
  return parseCartesian(expr, color, speed, thickness);
}

function parseCartesian(
  expr: string,
  color: string,
  speed: number,
  thickness: number,
): SingleParseResult {
  // Strip "y=" or "f(x)=" prefix
  let cleaned = expr.replace(/^\s*y\s*=\s*/i, '');
  cleaned = cleaned.replace(/^\s*f\s*\(\s*x\s*\)\s*=\s*/i, '');

  if (!cleaned.trim()) {
    return { definition: null, error: null };
  }

  const normalized = normalizeUnicode(cleaned);

  try {
    const compiled = compile(normalized);
    compiled.evaluate({ x: 1 }); // test eval

    return {
      definition: {
        mode: 'cartesian',
        expression: normalized,
        compiled,
        color,
        speed,
        thickness,
      },
      error: null,
    };
  } catch (err) {
    return {
      definition: null,
      error: err instanceof Error ? err.message : 'Invalid expression',
    };
  }
}

function parseParametric(
  expr: string,
  color: string,
  speed: number,
  thickness: number,
): SingleParseResult {
  // Split on ; to find x(t) and y(t) parts
  const parts = expr.split(';').map(p => p.trim()).filter(Boolean);

  let xPart: string | null = null;
  let yPart: string | null = null;

  for (const part of parts) {
    if (PARAMETRIC_X_RE.test(part)) {
      xPart = part.replace(PARAMETRIC_X_RE, '').trim();
    } else if (PARAMETRIC_Y_RE.test(part)) {
      yPart = part.replace(PARAMETRIC_Y_RE, '').trim();
    }
  }

  if (!xPart) {
    return { definition: null, error: 'Parametric: missing x(t) expression after x(t)=' };
  }
  if (!yPart) {
    return { definition: null, error: 'Parametric: missing y(t) expression. Use: x(t)=…;y(t)=…' };
  }

  const normX = normalizeUnicode(xPart);
  const normY = normalizeUnicode(yPart);

  let compiledX: EvalFunction;
  try {
    compiledX = compile(normX);
    compiledX.evaluate({ t: 1 });
  } catch (err) {
    return {
      definition: null,
      error: `x(t): ${err instanceof Error ? err.message : 'Invalid expression'}`,
    };
  }

  let compiledY: EvalFunction;
  try {
    compiledY = compile(normY);
    compiledY.evaluate({ t: 1 });
  } catch (err) {
    return {
      definition: null,
      error: `y(t): ${err instanceof Error ? err.message : 'Invalid expression'}`,
    };
  }

  return {
    definition: {
      mode: 'parametric',
      xExpression: normX,
      yExpression: normY,
      compiledX,
      compiledY,
      color,
      speed,
      thickness,
      tMin: 0,
      tMax: 2 * Math.PI,
    },
    error: null,
  };
}

function parsePolar(
  expr: string,
  color: string,
  speed: number,
  thickness: number,
): SingleParseResult {
  // Strip "r=", "r(t)=", "r(theta)=", "r(θ)=" prefix
  let cleaned = expr.replace(POLAR_RE, '').trim();

  if (!cleaned) {
    return { definition: null, error: null };
  }

  // Normalize theta/θ → t so math.js evaluates with { t }
  cleaned = cleaned.replace(/\btheta\b/gi, 't');
  cleaned = cleaned.replace(/θ/g, 't');

  const normalized = normalizeUnicode(cleaned);

  try {
    const compiled = compile(normalized);
    compiled.evaluate({ t: 1 }); // test eval

    return {
      definition: {
        mode: 'polar',
        expression: normalized,
        compiled,
        color,
        speed,
        thickness,
        tMin: 0,
        tMax: 2 * Math.PI,
      },
      error: null,
    };
  } catch (err) {
    return {
      definition: null,
      error: `Polar r(t): ${err instanceof Error ? err.message : 'Invalid expression'}`,
    };
  }
}

// ── Implicit Detection & Parsing ───────────────────────────────

/**
 * Detects whether an expression is an implicit equation: F(x,y)=0
 * Requirements:
 *  - Contains "=0" (at the end)
 *  - Contains both x and y as variables (not inside function names)
 */
function isImplicitEquation(expr: string): boolean {
  // Must end with =0 (possibly with whitespace)
  if (!/=\s*0\s*$/.test(expr)) return false;

  // Strip the =0 to get the LHS
  const lhs = expr.replace(/=\s*0\s*$/, '');
  if (!lhs.trim()) return false;

  // Check for x and y as standalone variables (not inside function names)
  // Use word boundaries: \bx\b matches "x" but not "exp" or "max"
  const hasX = /\bx\b/.test(lhs);
  const hasY = /\by\b/.test(lhs);

  return hasX && hasY;
}

function parseImplicit(
  expr: string,
  color: string,
  speed: number,
  thickness: number,
): SingleParseResult {
  // Strip "=0" from the end
  let lhs = expr.replace(/=\s*0\s*$/, '').trim();

  if (!lhs) {
    return { definition: null, error: null };
  }

  const normalized = normalizeUnicode(lhs);

  try {
    const compiled = compile(normalized);
    // Test evaluation
    compiled.evaluate({ x: 1, y: 1 });

    return {
      definition: {
        mode: 'implicit',
        expression: normalized,
        compiled,
        color,
        speed,
        thickness,
      },
      error: null,
    };
  } catch (err) {
    return {
      definition: null,
      error: `Implicit: ${err instanceof Error ? err.message : 'Invalid expression'}`,
    };
  }
}

// ── Main Unified Parser ────────────────────────────────────────

/**
 * Parses the full unified input string.
 *
 * Syntax:
 *   - Multiple curves separated by |
 *   - Parametric x/y separated by ;
 *   - Metadata (color, speed/thickness) after commas
 *
 * Examples:
 *   "y=sin(x),red,52"
 *   "x(t)=cos(t);y(t)=sin(t),cyan,63"
 *   "y=sin(x),red,52 | y=cos(x),yellow,34"
 */
export function parseUnifiedInput(
  rawInput: string,
  defaults: EquationMetadata,
): UnifiedParseResult {
  if (!rawInput.trim()) {
    return { definitions: [], errors: [] };
  }

  // Split on | for multiple curves
  const segments = rawInput.split('|');
  const definitions: GraphDefinition[] = [];
  const errors: string[] = [];

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i].trim();
    if (!segment) continue;

    // Use the default color for this position in the color cycle
    const segDefaults = { ...defaults };
    if (i > 0 && segments.length > 1) {
      // Don't override if the segment has its own color
      // (the parser will prefer extracted color over default)
    }

    const result = parseSingleDefinition(segment, segDefaults);

    if (result.error) {
      errors.push(segments.length > 1 ? `Curve ${i + 1}: ${result.error}` : result.error);
    }
    if (result.definition) {
      definitions.push(result.definition);
    }
  }

  return { definitions, errors };
}

// ── Safe Evaluation Helpers ────────────────────────────────────

/**
 * Safely evaluates a compiled expression with { x } scope.
 * Returns NaN for any non-finite, complex, or erroneous result.
 */
export function safeEvaluate(compiled: EvalFunction, x: number): number {
  try {
    const result = compiled.evaluate({ x });
    // Math.js returns Complex objects for sqrt(-1), etc.
    // Only accept plain finite numbers.
    if (typeof result === 'number') {
      return Number.isFinite(result) ? result : NaN;
    }
    // Attempt numeric coercion for BigNumber, etc.
    const num = Number(result);
    return Number.isFinite(num) ? num : NaN;
  } catch {
    return NaN;
  }
}

/**
 * Safely evaluates a compiled expression with { t } scope.
 * Returns NaN for any non-finite, complex, or erroneous result.
 */
export function safeEvaluateT(compiled: EvalFunction, t: number): number {
  try {
    const result = compiled.evaluate({ t });
    if (typeof result === 'number') {
      return Number.isFinite(result) ? result : NaN;
    }
    const num = Number(result);
    return Number.isFinite(num) ? num : NaN;
  } catch {
    return NaN;
  }
}

