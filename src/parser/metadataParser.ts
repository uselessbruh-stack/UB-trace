import { EquationMetadata, DEFAULT_METADATA } from '../types/equation';

/**
 * Parses the metadata portion of an equation input.
 *
 * Format: equation, COLOR, NN
 *   - COLOR: CSS color name or hex
 *   - NN: first digit = speed (0–9), second digit = thickness (1–9)
 *
 * Returns { expression, metadata }
 */

const CSS_COLOR_NAMES = new Set([
  'red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple',
  'white', 'black', 'pink', 'magenta', 'lime', 'teal', 'navy',
  'maroon', 'olive', 'aqua', 'fuchsia', 'silver', 'gray', 'grey',
  'coral', 'salmon', 'tomato', 'gold', 'khaki', 'violet', 'indigo',
  'crimson', 'turquoise', 'chartreuse', 'orchid', 'plum', 'sienna',
  'peru', 'tan', 'wheat', 'ivory', 'beige', 'linen', 'azure',
]);

function isValidColor(str: string): boolean {
  const trimmed = str.trim().toLowerCase();
  if (CSS_COLOR_NAMES.has(trimmed)) return true;
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return true;
  return false;
}

export interface ParsedInput {
  expression: string;
  metadata: EquationMetadata;
}

export function parseMetadata(rawInput: string): ParsedInput {
  const metadata: EquationMetadata = { ...DEFAULT_METADATA };

  // Split by commas, but be careful: the equation itself might not contain commas
  // We look for the pattern: equation, color, digits
  // Strategy: split from the right to find metadata parts
  const parts = rawInput.split(',');

  if (parts.length === 1) {
    // No metadata
    return { expression: rawInput.trim(), metadata };
  }

  // Try to parse from the right
  let expression = rawInput.trim();
  const candidates = parts.map(p => p.trim());

  // Last part might be the speed/thickness digits
  // Second-to-last might be the color
  // Everything before is the equation

  if (parts.length >= 3) {
    const lastPart = candidates[candidates.length - 1];
    const colorPart = candidates[candidates.length - 2];
    const exprParts = candidates.slice(0, candidates.length - 2);

    // Check if color part is valid
    if (isValidColor(colorPart)) {
      metadata.color = colorPart.trim().toLowerCase();
      if (metadata.color.startsWith('#')) {
        // keep as-is
      }

      // Parse speed/thickness from last part
      parseSpeedThickness(lastPart, metadata);
      expression = exprParts.join(',').trim();
    } else {
      // Maybe it's just equation, digits (no color)
      // Or equation, color (no digits)
      // Try equation, color
      if (isValidColor(lastPart)) {
        metadata.color = lastPart.toLowerCase();
        expression = candidates.slice(0, candidates.length - 1).join(',').trim();
      }
    }
  } else if (parts.length === 2) {
    const lastPart = candidates[candidates.length - 1];

    if (isValidColor(lastPart)) {
      metadata.color = lastPart.toLowerCase();
      expression = candidates[0];
    } else if (/^\d{1,2}$/.test(lastPart)) {
      parseSpeedThickness(lastPart, metadata);
      expression = candidates[0];
    }
  }

  return { expression, metadata };
}

function parseSpeedThickness(str: string, metadata: EquationMetadata): void {
  const trimmed = str.trim();
  if (/^\d{2}$/.test(trimmed)) {
    metadata.speed = Math.min(9, Math.max(0, parseInt(trimmed[0], 10)));
    metadata.thickness = Math.min(9, Math.max(1, parseInt(trimmed[1], 10)));
  } else if (/^\d$/.test(trimmed)) {
    metadata.speed = Math.min(9, Math.max(0, parseInt(trimmed, 10)));
  }
}
