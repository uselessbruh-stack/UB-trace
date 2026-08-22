/**
 * Normalizes Unicode mathematical symbols to math.js-compatible ASCII.
 * Preserves the user's visible input; this runs on a copy for evaluation.
 */

const UNICODE_MAP: [RegExp, string][] = [
  // Superscript digits → ^N
  [/⁰/g, '^0'],
  [/¹/g, '^1'],
  [/²/g, '^2'],
  [/³/g, '^3'],
  [/⁴/g, '^4'],
  [/⁵/g, '^5'],
  [/⁶/g, '^6'],
  [/⁷/g, '^7'],
  [/⁸/g, '^8'],
  [/⁹/g, '^9'],

  // Operators
  [/×/g, '*'],
  [/÷/g, '/'],
  [/·/g, '*'],
  [/−/g, '-'], // Unicode minus

  // Constants
  [/π/g, 'pi'],
  [/∞/g, 'Infinity'],
  [/θ/g, 'theta'],
  [/α/g, 'alpha'],
  [/β/g, 'beta'],
  [/γ/g, 'gamma'],

  // sqrt symbol: √(expr) or √expr
  [/√\(([^)]+)\)/g, 'sqrt($1)'],
  [/√(\w+)/g, 'sqrt($1)'],

  // eˣ notation
  [/eˣ/g, 'exp(x)'],
];

// Implicit multiplication patterns:
// "2x" → "2*x", "3sin" → "3*sin", ")(", "x(", etc.
const IMPLICIT_MULT_PATTERNS: [RegExp, string][] = [
  // number followed by letter (not part of function name handled below)
  [/(\d)([a-zA-Z])/g, '$1*$2'],
  // closing paren followed by opening paren
  [/\)\(/g, ')*('],
  // closing paren followed by letter
  [/\)([a-zA-Z])/g, ')*$1'],
  // number followed by opening paren
  [/(\d)\(/g, '$1*('],
  // letter followed by opening paren that's not a function call
  // This is trickier — we handle it by NOT adding * before known functions
];

// Known function names that should NOT have * inserted before their parens
const KNOWN_FUNCTIONS = new Set([
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan',
  'sinh', 'cosh', 'tanh',
  'sqrt', 'cbrt', 'log', 'ln', 'log10', 'log2',
  'abs', 'exp', 'pow',
  'floor', 'ceil', 'round',
  'sec', 'csc', 'cot',
]);

export function normalizeUnicode(input: string): string {
  let result = input;

  // Apply Unicode replacements
  for (const [pattern, replacement] of UNICODE_MAP) {
    result = result.replace(pattern, replacement);
  }

  // Apply implicit multiplication
  for (const [pattern, replacement] of IMPLICIT_MULT_PATTERNS) {
    result = result.replace(pattern, replacement);
  }

  // Fix cases where implicit multiplication was incorrectly inserted
  // before known function names: "2*sin" is correct, "si*n" is not
  // We need to undo "s*i*n" type splits — but our regex is \d followed by letter,
  // so "2sin" → "2*sin" which is correct.
  // But "xsin" → "x*sin" which should also be correct (x * sin).
  // The main issue: "sin(" should not become "si*n*(", let's verify the regex
  // doesn't break function names by only matching \d before letters.

  // Handle "ln" special case — math.js uses log for natural log
  result = result.replace(/\bln\b/g, 'log');

  return result;
}

export function isKnownFunction(name: string): boolean {
  return KNOWN_FUNCTIONS.has(name);
}
