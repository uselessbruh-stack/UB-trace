import { CoordinateSystem } from './coordinateSystem';
import { GraphSettings } from '../types/graph';
import { SamplePoint } from './sampler';

/**
 * Renders the graph canvas: background, grid, axes, labels, and curves.
 */
export class GraphRenderer {
  private ctx: CanvasRenderingContext2D;
  private cs: CoordinateSystem;
  private settings: GraphSettings;
  private dpr: number;

  constructor(
    ctx: CanvasRenderingContext2D,
    cs: CoordinateSystem,
    settings: GraphSettings,
    dpr: number = window.devicePixelRatio || 1,
  ) {
    this.ctx = ctx;
    this.cs = cs;
    this.settings = settings;
    this.dpr = dpr;
  }

  update(cs: CoordinateSystem, settings: GraphSettings) {
    this.cs = cs;
    this.settings = settings;
  }

  /** Clear the entire canvas */
  clear() {
    this.ctx.fillStyle = this.settings.backgroundColor;
    this.ctx.fillRect(0, 0, this.cs.canvasWidth * this.dpr, this.cs.canvasHeight * this.dpr);
  }

  /** Render grid lines */
  renderGrid() {
    if (!this.settings.grid.visible) return;

    const spacing = this.cs.computeGridSpacing();
    const { xMin, xMax, yMin, yMax } = this.cs.viewport;
    const ctx = this.ctx;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.strokeStyle = this.settings.gridColor;
    ctx.lineWidth = 0.5;

    // Vertical grid lines
    const startX = Math.ceil(xMin / spacing) * spacing;
    for (let x = startX; x <= xMax; x += spacing) {
      const px = this.cs.toCanvasX(x);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, this.cs.canvasHeight);
      ctx.stroke();
    }

    // Horizontal grid lines
    const startY = Math.ceil(yMin / spacing) * spacing;
    for (let y = startY; y <= yMax; y += spacing) {
      const py = this.cs.toCanvasY(y);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(this.cs.canvasWidth, py);
      ctx.stroke();
    }

    ctx.restore();
  }

  /** Render x and y axes */
  renderAxes() {
    if (!this.settings.axes.visible) return;

    const ctx = this.ctx;
    const { xMin, xMax, yMin, yMax } = this.cs.viewport;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.strokeStyle = this.settings.axesColor;
    ctx.lineWidth = 1;

    // Y axis (x = 0)
    if (xMin <= 0 && xMax >= 0) {
      const px = this.cs.toCanvasX(0);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, this.cs.canvasHeight);
      ctx.stroke();
    }

    // X axis (y = 0)
    if (yMin <= 0 && yMax >= 0) {
      const py = this.cs.toCanvasY(0);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(this.cs.canvasWidth, py);
      ctx.stroke();
    }

    ctx.restore();
  }

  /** Render tick labels on axes */
  renderLabels() {
    if (!this.settings.axes.showLabels) return;

    const spacing = this.cs.computeGridSpacing();
    const { xMin, xMax, yMin, yMax } = this.cs.viewport;
    const ctx = this.ctx;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.fillStyle = this.settings.labelColor;
    ctx.font = '10px "IBM Plex Mono", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    // Where to draw labels (at y=0 axis if visible, else at bottom)
    const axisY = (yMin <= 0 && yMax >= 0)
      ? Math.min(this.cs.toCanvasY(0) + 4, this.cs.canvasHeight - 14)
      : this.cs.canvasHeight - 14;

    // X labels
    const startX = Math.ceil(xMin / spacing) * spacing;
    for (let x = startX; x <= xMax; x += spacing) {
      if (Math.abs(x) < spacing * 0.01) continue; // skip origin
      const px = this.cs.toCanvasX(x);
      const label = formatTickLabel(x, spacing);
      ctx.fillText(label, px, axisY);
    }

    // Y labels
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    const axisX = (xMin <= 0 && xMax >= 0)
      ? Math.max(this.cs.toCanvasX(0) - 4, 30)
      : 30;

    const startY = Math.ceil(yMin / spacing) * spacing;
    for (let y = startY; y <= yMax; y += spacing) {
      if (Math.abs(y) < spacing * 0.01) continue;
      const py = this.cs.toCanvasY(y);
      const label = formatTickLabel(y, spacing);
      ctx.fillText(label, axisX, py);
    }

    // Origin label
    if (xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('0', this.cs.toCanvasX(0) - 4, this.cs.toCanvasY(0) + 4);
    }

    ctx.restore();
  }

  /**
   * Render a curve from sampled segments.
   * Animation expands outward from x = 0 (the origin) in both directions.
   *
   * @param segments - Arrays of continuous sample points
   * @param color - CSS color string
   * @param thickness - Line width in pixels
   * @param progress - Animation progress 0–1 (1 = fully drawn)
   */
  renderCurve(
    segments: SamplePoint[][],
    color: string,
    thickness: number,
    progress: number = 1,
  ) {
    const ctx = this.ctx;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (progress >= 1) {
      // Fully drawn — render all segments without clipping
      for (const segment of segments) {
        if (segment.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(this.cs.toCanvasX(segment[0].x), this.cs.toCanvasY(segment[0].y));
        for (let i = 1; i < segment.length; i++) {
          ctx.lineTo(this.cs.toCanvasX(segment[i].x), this.cs.toCanvasY(segment[i].y));
        }
        ctx.stroke();
      }
    } else if (progress > 0) {
      // Animate outward from x = 0
      // Eased progress for smooth acceleration
      const easedProgress = easeOutCubic(progress);

      // The maximum |x| distance in the viewport
      const maxDist = Math.max(
        Math.abs(this.cs.viewport.xMin),
        Math.abs(this.cs.viewport.xMax),
      );
      const visibleRadius = easedProgress * maxDist;

      for (const segment of segments) {
        if (segment.length < 2) continue;

        // Draw only points within the visible radius from origin
        // We need to break the segment into sub-paths where |x| <= visibleRadius
        let inRange = false;
        let pathStarted = false;

        for (let i = 0; i < segment.length; i++) {
          const pt = segment[i];
          const withinRange = Math.abs(pt.x) <= visibleRadius;

          if (withinRange) {
            const px = this.cs.toCanvasX(pt.x);
            const py = this.cs.toCanvasY(pt.y);

            if (!inRange) {
              // Entering visible range — start a new sub-path
              if (pathStarted) ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(px, py);
              pathStarted = true;
            } else {
              ctx.lineTo(px, py);
            }
            inRange = true;
          } else {
            if (inRange) {
              // Just exited the range — close sub-path
              if (pathStarted) ctx.stroke();
              pathStarted = false;
            }
            inRange = false;
          }
        }

        if (pathStarted) ctx.stroke();
      }

      // Glow effect at the expanding edges
      if (progress < 0.95) {
        this.renderAnimationEdge(visibleRadius, color);
        this.renderAnimationEdge(-visibleRadius, color);
      }
    }
    // progress <= 0: draw nothing

    ctx.restore();
  }

  /** Render a subtle vertical glow line at the expanding animation edge */
  private renderAnimationEdge(mathX: number, color: string) {
    const ctx = this.ctx;
    const px = this.cs.toCanvasX(mathX);

    // Skip if outside canvas
    if (px < -10 || px > this.cs.canvasWidth + 10) return;

    const gradient = ctx.createLinearGradient(px - 8, 0, px + 8, 0);
    gradient.addColorStop(0, 'transparent');
    gradient.addColorStop(0.5, color);
    gradient.addColorStop(1, 'transparent');

    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = gradient;
    ctx.fillRect(px - 8, 0, 16, this.cs.canvasHeight);
    ctx.restore();
  }

  /**
   * Render a parametric curve with t-progressive animation.
   * Progress 0–1 maps to showing the first N points (ordered by t).
   */
  renderParametricCurve(
    segments: SamplePoint[][],
    color: string,
    thickness: number,
    progress: number = 1,
  ) {
    const ctx = this.ctx;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const totalPoints = segments.reduce((sum, seg) => sum + seg.length, 0);
    const easedProgress = progress >= 1 ? 1 : easeOutCubic(progress);
    const pointsToShow = progress >= 1
      ? totalPoints
      : Math.floor(totalPoints * easedProgress);

    let pointsDrawn = 0;
    let lastDrawnPx = 0;
    let lastDrawnPy = 0;

    for (const segment of segments) {
      if (pointsDrawn >= pointsToShow) break;

      const segPointsAvailable = Math.min(segment.length, pointsToShow - pointsDrawn);

      if (segPointsAvailable < 2) {
        pointsDrawn += segPointsAvailable;
        if (segPointsAvailable === 1) {
          lastDrawnPx = this.cs.toCanvasX(segment[0].x);
          lastDrawnPy = this.cs.toCanvasY(segment[0].y);
        }
        continue;
      }

      ctx.beginPath();
      const startPx = this.cs.toCanvasX(segment[0].x);
      const startPy = this.cs.toCanvasY(segment[0].y);
      ctx.moveTo(startPx, startPy);

      for (let i = 1; i < segPointsAvailable; i++) {
        const px = this.cs.toCanvasX(segment[i].x);
        const py = this.cs.toCanvasY(segment[i].y);
        ctx.lineTo(px, py);
        lastDrawnPx = px;
        lastDrawnPy = py;
      }

      ctx.stroke();
      pointsDrawn += segPointsAvailable;
    }

    // Glow dot at the tip of the drawing animation
    if (progress > 0.01 && progress < 0.98 && pointsDrawn > 0) {
      ctx.beginPath();
      ctx.arc(lastDrawnPx, lastDrawnPy, thickness + 3, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.6;
      ctx.fill();

      // Outer glow
      ctx.beginPath();
      ctx.arc(lastDrawnPx, lastDrawnPy, thickness + 8, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.15;
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Render an implicit curve from marching-squares contour chains.
   * Progressive animation reveals chains point-by-point.
   */
  renderImplicitCurve(
    chains: { points: { x: number; y: number }[] }[],
    totalPoints: number,
    color: string,
    thickness: number,
    progress: number = 1,
  ) {
    if (chains.length === 0) return;

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const easedProgress = progress >= 1 ? 1 : easeOutCubic(progress);
    const pointsToShow = progress >= 1
      ? totalPoints
      : Math.floor(totalPoints * easedProgress);

    let pointsDrawn = 0;
    let lastPx = 0;
    let lastPy = 0;

    for (const chain of chains) {
      if (pointsDrawn >= pointsToShow) break;

      const available = Math.min(chain.points.length, pointsToShow - pointsDrawn);
      if (available < 2) {
        pointsDrawn += available;
        if (available === 1) {
          lastPx = this.cs.toCanvasX(chain.points[0].x);
          lastPy = this.cs.toCanvasY(chain.points[0].y);
        }
        continue;
      }

      ctx.beginPath();
      const p0 = chain.points[0];
      const px0 = this.cs.toCanvasX(p0.x);
      const py0 = this.cs.toCanvasY(p0.y);
      ctx.moveTo(px0, py0);

      for (let i = 1; i < available; i++) {
        const pt = chain.points[i];
        lastPx = this.cs.toCanvasX(pt.x);
        lastPy = this.cs.toCanvasY(pt.y);
        ctx.lineTo(lastPx, lastPy);
      }

      ctx.stroke();
      pointsDrawn += available;
    }

    // Glow dot at animation tip
    if (progress > 0.01 && progress < 0.98 && pointsDrawn > 0) {
      ctx.beginPath();
      ctx.arc(lastPx, lastPy, thickness + 3, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.6;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(lastPx, lastPy, thickness + 8, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.15;
      ctx.fill();
    }

    ctx.restore();
  }

  /** Render coordinate crosshair at mouse position */
  renderCrosshair(canvasX: number, canvasY: number) {
    const ctx = this.ctx;
    const mathX = this.cs.toMathX(canvasX);
    const mathY = this.cs.toMathY(canvasY);

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Crosshair lines
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 0.5;
    ctx.setLineDash([4, 4]);

    ctx.beginPath();
    ctx.moveTo(canvasX, 0);
    ctx.lineTo(canvasX, this.cs.canvasHeight);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, canvasY);
    ctx.lineTo(this.cs.canvasWidth, canvasY);
    ctx.stroke();

    ctx.setLineDash([]);

    // Coordinate label
    const label = `(${mathX.toFixed(3)}, ${mathY.toFixed(3)})`;
    ctx.fillStyle = '#cccccc';
    ctx.font = '11px "IBM Plex Mono", "Courier New", monospace';

    // Position the label to avoid going off-screen
    const textWidth = ctx.measureText(label).width;
    let labelX = canvasX + 10;
    let labelY = canvasY - 10;
    if (labelX + textWidth > this.cs.canvasWidth) labelX = canvasX - textWidth - 10;
    if (labelY < 14) labelY = canvasY + 20;

    ctx.fillText(label, labelX, labelY);

    ctx.restore();
  }

  /** Render CRT scanline effect (very subtle) */
  renderScanlines() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.03)';
    for (let y = 0; y < this.cs.canvasHeight; y += 3) {
      ctx.fillRect(0, y, this.cs.canvasWidth, 1);
    }

    ctx.restore();
  }
}

/** Format a number for tick labels, removing trailing zeros */
function formatTickLabel(value: number, spacing: number): string {
  const decimals = Math.max(0, -Math.floor(Math.log10(spacing)) + 1);
  return value.toFixed(Math.min(decimals, 6)).replace(/\.?0+$/, '');
}

/** Ease-out cubic for smooth deceleration */
function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}
