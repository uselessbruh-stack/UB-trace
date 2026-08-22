import { Viewport } from '../types/graph';

/**
 * Transforms between mathematical coordinates and canvas pixel coordinates.
 */
export class CoordinateSystem {
  viewport: Viewport;
  canvasWidth: number;
  canvasHeight: number;

  constructor(viewport: Viewport, canvasWidth: number, canvasHeight: number) {
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;

    // Enforce equal scale (pixels per math unit) in both axes
    // so grid cells are always square.
    const rawMathW = viewport.xMax - viewport.xMin;
    const rawMathH = viewport.yMax - viewport.yMin;
    const rawScaleX = canvasWidth / rawMathW;
    const rawScaleY = canvasHeight / rawMathH;

    if (rawScaleX < rawScaleY) {
      // Y has more pixels per unit → expand Y range to match
      const adjustedMathH = canvasHeight / rawScaleX;
      const cy = (viewport.yMin + viewport.yMax) / 2;
      this.viewport = {
        ...viewport,
        yMin: cy - adjustedMathH / 2,
        yMax: cy + adjustedMathH / 2,
      };
    } else {
      // X has more pixels per unit → expand X range to match
      const adjustedMathW = canvasWidth / rawScaleY;
      const cx = (viewport.xMin + viewport.xMax) / 2;
      this.viewport = {
        ...viewport,
        xMin: cx - adjustedMathW / 2,
        xMax: cx + adjustedMathW / 2,
      };
    }
  }

  /** Mathematical x → canvas pixel x */
  toCanvasX(mathX: number): number {
    const { xMin, xMax } = this.viewport;
    return ((mathX - xMin) / (xMax - xMin)) * this.canvasWidth;
  }

  /** Mathematical y → canvas pixel y (inverted: y increases upward) */
  toCanvasY(mathY: number): number {
    const { yMin, yMax } = this.viewport;
    return this.canvasHeight - ((mathY - yMin) / (yMax - yMin)) * this.canvasHeight;
  }

  /** Canvas pixel x → mathematical x */
  toMathX(canvasX: number): number {
    const { xMin, xMax } = this.viewport;
    return xMin + (canvasX / this.canvasWidth) * (xMax - xMin);
  }

  /** Canvas pixel y → mathematical y */
  toMathY(canvasY: number): number {
    const { yMin, yMax } = this.viewport;
    return yMax - (canvasY / this.canvasHeight) * (yMax - yMin);
  }

  /** Width of the viewport in math units */
  get mathWidth(): number {
    return this.viewport.xMax - this.viewport.xMin;
  }

  /** Height of the viewport in math units */
  get mathHeight(): number {
    return this.viewport.yMax - this.viewport.yMin;
  }

  /** Pixels per math unit in x */
  get scaleX(): number {
    return this.canvasWidth / this.mathWidth;
  }

  /** Pixels per math unit in y */
  get scaleY(): number {
    return this.canvasHeight / this.mathHeight;
  }

  /**
   * Computes a "nice" grid spacing based on the viewport range.
   * Returns spacing in math units.
   */
  computeGridSpacing(): number {
    const range = Math.max(this.mathWidth, this.mathHeight);
    const rawStep = range / 10;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const normalized = rawStep / magnitude;

    let niceStep: number;
    if (normalized <= 1.5) niceStep = 1;
    else if (normalized <= 3.5) niceStep = 2;
    else if (normalized <= 7.5) niceStep = 5;
    else niceStep = 10;

    return niceStep * magnitude;
  }

  /**
   * Zoom centered on a specific canvas point.
   */
  zoom(canvasX: number, canvasY: number, factor: number): Viewport {
    const mathX = this.toMathX(canvasX);
    const mathY = this.toMathY(canvasY);

    const newWidth = this.mathWidth * factor;
    const newHeight = this.mathHeight * factor;

    // Maintain the ratio of the zoom center within the viewport
    const ratioX = (mathX - this.viewport.xMin) / this.mathWidth;
    const ratioY = (mathY - this.viewport.yMin) / this.mathHeight;

    return {
      xMin: mathX - ratioX * newWidth,
      xMax: mathX + (1 - ratioX) * newWidth,
      yMin: mathY - ratioY * newHeight,
      yMax: mathY + (1 - ratioY) * newHeight,
    };
  }

  /**
   * Pan by canvas pixel deltas.
   */
  pan(deltaCanvasX: number, deltaCanvasY: number): Viewport {
    const deltaMathX = -(deltaCanvasX / this.canvasWidth) * this.mathWidth;
    const deltaMathY = (deltaCanvasY / this.canvasHeight) * this.mathHeight;

    return {
      xMin: this.viewport.xMin + deltaMathX,
      xMax: this.viewport.xMax + deltaMathX,
      yMin: this.viewport.yMin + deltaMathY,
      yMax: this.viewport.yMax + deltaMathY,
    };
  }
}
