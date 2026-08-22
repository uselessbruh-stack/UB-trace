import React, { useRef, useEffect, useCallback } from 'react';
import { useGraphStore } from '../../state/graphStore';
import { CoordinateSystem } from '../../graph/coordinateSystem';
import { GraphRenderer } from '../../graph/renderer';
import { sampleEquation, sampleParametric, samplePolar, segmentPoints, SamplePoint } from '../../graph/sampler';
import { generateImplicitContour, ContourChain } from '../../graph/implicit/marchingSquares';
import { parseUnifiedInput, GraphDefinition } from '../../parser/equationParser';
import './GraphCanvas.css';

// ── Compiled cache: one equation → multiple definitions ────────
interface CachedEquation {
  rawInput: string;
  definitions: GraphDefinition[];
}

interface CompiledCache {
  [equationId: string]: CachedEquation;
}

// ── Pre-sampled cache: computed once, used every frame ─────────
interface SampledCurve {
  segments: SamplePoint[][];  // for cartesian/parametric/polar
  contourChains?: ContourChain[]; // for implicit
  totalContourPoints?: number;    // for implicit animation
  mode: 'cartesian' | 'parametric' | 'polar' | 'implicit';
  color: string;
  thickness: number;
}

interface SampledEquation {
  cacheKey: string; // rawInput + viewport hash
  curves: SampledCurve[];
}

interface SampleCache {
  [equationId: string]: SampledEquation;
}

/** Per-equation animation state kept in a ref (not React state) */
interface AnimState {
  progress: number;      // 0–1
  speed: number;         // 1–100
  startTime: number;
  active: boolean;
  paused: boolean;
  pausedProgress: number;
}

/**
 * Maps speed 1–100 to animation duration in milliseconds.
 * Must match animation.ts exactly.
 */
function speedToDuration(speed: number): number {
  const clamped = Math.max(1, Math.min(100, speed));
  const maxDuration = 30000;
  const minDuration = 1000;
  return maxDuration * Math.pow(minDuration / maxDuration, (clamped - 1) / 99);
}

export const GraphCanvas: React.FC = () => {
  const { state, dispatch } = useGraphStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const compiledCache = useRef<CompiledCache>({});
  const sampleCache = useRef<SampleCache>({});
  const animCache = useRef<Record<string, AnimState>>({});
  const mousePos = useRef<{ x: number; y: number } | null>(null);
  const isDragging = useRef(false);
  const lastDragPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const touchStartDist = useRef<number | null>(null);
  const rafId = useRef<number | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  // ── Resize observer ──────────────────────────────────────────
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const observer = new ResizeObserver(() => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // ── Compile equations when plottedInput changes ──────────────
  useEffect(() => {
    const cache = compiledCache.current;
    for (const eq of state.equations) {
      const cached = cache[eq.id];
      if (!cached || cached.rawInput !== eq.plottedInput) {
        if (eq.plottedInput.trim()) {
          const result = parseUnifiedInput(eq.plottedInput, eq.metadata);
          cache[eq.id] = {
            rawInput: eq.plottedInput,
            definitions: result.definitions,
          };
        } else {
          cache[eq.id] = { rawInput: eq.plottedInput, definitions: [] };
        }
        // Invalidate sample cache when plotted input changes
        delete sampleCache.current[eq.id];
      }
    }

    // Clean up removed equations
    for (const id of Object.keys(cache)) {
      if (!state.equations.find(eq => eq.id === id)) {
        delete cache[id];
        delete sampleCache.current[id];
      }
    }
  }, [state.equations.map(e => e.plottedInput).join('|')]);

  // ── Watch for animation triggers ─────────────────────────────
  useEffect(() => {
    for (const eq of state.equations) {
      if (eq.isAnimating && eq.animationProgress === 0) {
        const existing = animCache.current[eq.id];
        if (!existing || !existing.active) {
          // Get speed from parsed definitions
          const cached = compiledCache.current[eq.id];
          const speed = cached?.definitions[0]?.speed ?? eq.metadata.speed;
          animCache.current[eq.id] = {
            progress: 0,
            speed,
            startTime: performance.now(),
            active: true,
            paused: false,
            pausedProgress: 0,
          };
        }
      }
    }
  }, [state.equations]);

  // ── Sample computation (cached, only recomputed on viewport/input change) ──
  const computeSamples = useCallback(
    (equationId: string, definitions: GraphDefinition[], cs: CoordinateSystem, width: number): SampledCurve[] => {
      // Build cache key from viewport + rawInput
      const v = cs.viewport;
      const cacheKey = `${v.xMin},${v.xMax},${v.yMin},${v.yMax},${width}`;
      const existingSample = sampleCache.current[equationId];

      if (existingSample && existingSample.cacheKey === cacheKey) {
        return existingSample.curves;
      }

      const viewportHeight = v.yMax - v.yMin;
      const curves: SampledCurve[] = [];

      for (const def of definitions) {
        if (def.mode === 'parametric') {
          const samples = sampleParametric(
            def.compiledX,
            def.compiledY,
            def.tMin,
            def.tMax,
            Math.max(800, Math.floor(width * 2)),
          );
          const segments = segmentPoints(samples, viewportHeight, true);
          curves.push({
            segments,
            mode: 'parametric',
            color: def.color,
            thickness: def.thickness,
          });
        } else if (def.mode === 'polar') {
          const samples = samplePolar(
            def.compiled,
            def.tMin,
            def.tMax,
            Math.max(800, Math.floor(width * 2)),
          );
          // Polar produces Cartesian x/y points, use parametric segmenting
          const segments = segmentPoints(samples, viewportHeight, true);
          curves.push({
            segments,
            mode: 'polar',
            color: def.color,
            thickness: def.thickness,
          });
        } else if (def.mode === 'implicit') {
          // Adaptive resolution based on canvas size
          const resolution = Math.max(150, Math.min(300, Math.floor(width / 3)));
          const contour = generateImplicitContour(
            def.compiled,
            v.xMin, v.xMax,
            v.yMin, v.yMax,
            resolution,
          );
          curves.push({
            segments: [],
            contourChains: contour.chains,
            totalContourPoints: contour.totalPoints,
            mode: 'implicit',
            color: def.color,
            thickness: def.thickness,
          });
        } else {
          const samples = sampleEquation(
            def.compiled,
            v.xMin,
            v.xMax,
            Math.max(800, Math.floor(width * 2)),
          );
          const segments = segmentPoints(samples, viewportHeight, false);
          curves.push({
            segments,
            mode: 'cartesian',
            color: def.color,
            thickness: def.thickness,
          });
        }
      }

      sampleCache.current[equationId] = { cacheKey, curves };
      return curves;
    },
    [],
  );

  // ── Render loop ──────────────────────────────────────────────
  const renderFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    if (width <= 0 || height <= 0) return;

    const currentState = stateRef.current;
    const cs = new CoordinateSystem(currentState.settings.viewport, width, height);
    const renderer = new GraphRenderer(ctx, cs, currentState.settings, dpr);

    // 1. Clear canvas completely each frame
    renderer.clear();

    // 2. Render static background layers
    renderer.renderGrid();
    renderer.renderAxes();
    renderer.renderLabels();

    // 3. Render curves
    const now = performance.now();
    const cache = compiledCache.current;
    const anims = animCache.current;

    for (const eq of currentState.equations) {
      if (!eq.visible) continue;

      const cached = cache[eq.id];
      if (!cached || cached.definitions.length === 0) continue;

      // Compute or retrieve cached samples
      const curves = computeSamples(eq.id, cached.definitions, cs, width);
      if (curves.length === 0) continue;

      // Determine animation progress for this row
      let progress = 1;
      const anim = anims[eq.id];

      if (anim && anim.active) {
        if (!anim.paused) {
          const duration = speedToDuration(anim.speed);
          const elapsed = now - anim.startTime;
          anim.progress = Math.min(1, elapsed / duration);
          if (anim.progress >= 1) {
            anim.active = false;
            anim.progress = 1;
            dispatch({ type: 'SET_EQUATION_PROGRESS', id: eq.id, progress: 1, isAnimating: false });
          }
        }
        progress = anim.progress;
      } else if (eq.animationProgress < 1 && eq.isAnimating) {
        progress = eq.animationProgress;
      } else {
        progress = eq.animationProgress;
      }

      // Render each curve
      for (const curve of curves) {
        if (curve.mode === 'implicit' && curve.contourChains) {
          renderer.renderImplicitCurve(
            curve.contourChains,
            curve.totalContourPoints ?? 0,
            curve.color,
            curve.thickness,
            progress,
          );
        } else if (curve.mode === 'parametric' || curve.mode === 'polar') {
          renderer.renderParametricCurve(
            curve.segments,
            curve.color,
            curve.thickness,
            progress,
          );
        } else {
          renderer.renderCurve(
            curve.segments,
            curve.color,
            curve.thickness,
            progress,
          );
        }
      }
    }

    // 4. Crosshair overlay
    if (mousePos.current) {
      renderer.renderCrosshair(mousePos.current.x, mousePos.current.y);
    }

    // 5. Scanline overlay
    renderer.renderScanlines();

    rafId.current = requestAnimationFrame(renderFrame);
  }, [computeSamples]);

  // Start/stop render loop
  useEffect(() => {
    rafId.current = requestAnimationFrame(renderFrame);
    return () => {
      if (rafId.current) cancelAnimationFrame(rafId.current);
    };
  }, [renderFrame]);

  // Invalidate sample cache when viewport changes
  useEffect(() => {
    // Clear all sample caches so they recompute with new viewport
    sampleCache.current = {};
  }, [
    state.settings.viewport.xMin,
    state.settings.viewport.xMax,
    state.settings.viewport.yMin,
    state.settings.viewport.yMax,
  ]);

  // ── Mouse interactions ───────────────────────────────────────
  const getCanvasPos = useCallback((e: React.MouseEvent | MouseEvent): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const pos = getCanvasPos(e);
    mousePos.current = pos;

    if (isDragging.current) {
      const dx = e.clientX - lastDragPos.current.x;
      const dy = e.clientY - lastDragPos.current.y;
      lastDragPos.current = { x: e.clientX, y: e.clientY };

      const canvas = canvasRef.current;
      if (!canvas) return;

      const dpr = window.devicePixelRatio || 1;
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const cs = new CoordinateSystem(stateRef.current.settings.viewport, w, h);
      const newViewport = cs.pan(dx, dy);
      dispatch({ type: 'SET_VIEWPORT', viewport: newViewport });
    }
  }, [dispatch, getCanvasPos]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    isDragging.current = true;
    lastDragPos.current = { x: e.clientX, y: e.clientY };
    e.preventDefault();
  }, []);

  const handleMouseUp = useCallback(() => {
    isDragging.current = false;
  }, []);

  const handleMouseLeave = useCallback(() => {
    mousePos.current = null;
    isDragging.current = false;
  }, []);

  // ── Wheel zoom ───────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const posX = e.clientX - rect.left;
      const posY = e.clientY - rect.top;
      const factor = e.deltaY > 0 ? 1.1 : 0.9;

      const dpr = window.devicePixelRatio || 1;
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const cs = new CoordinateSystem(stateRef.current.settings.viewport, w, h);
      const newViewport = cs.zoom(posX, posY, factor);
      dispatch({ type: 'SET_VIEWPORT', viewport: newViewport });
    };

    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [dispatch]);

  // ── Touch interactions ───────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        isDragging.current = true;
        lastDragPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else if (e.touches.length === 2) {
        isDragging.current = false;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        touchStartDist.current = Math.sqrt(dx * dx + dy * dy);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();

      if (e.touches.length === 1 && isDragging.current) {
        const dx = e.touches[0].clientX - lastDragPos.current.x;
        const dy = e.touches[0].clientY - lastDragPos.current.y;
        lastDragPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };

        const dpr = window.devicePixelRatio || 1;
        const w = canvas.width / dpr;
        const h = canvas.height / dpr;
        const cs = new CoordinateSystem(stateRef.current.settings.viewport, w, h);
        const newViewport = cs.pan(dx, dy);
        dispatch({ type: 'SET_VIEWPORT', viewport: newViewport });
      } else if (e.touches.length === 2 && touchStartDist.current !== null) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const factor = touchStartDist.current / dist;
        touchStartDist.current = dist;

        const rect = canvas.getBoundingClientRect();
        const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left;
        const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top;

        const dpr = window.devicePixelRatio || 1;
        const w = canvas.width / dpr;
        const h = canvas.height / dpr;
        const cs = new CoordinateSystem(stateRef.current.settings.viewport, w, h);
        const newViewport = cs.zoom(cx, cy, factor);
        dispatch({ type: 'SET_VIEWPORT', viewport: newViewport });
      }
    };

    const onTouchEnd = () => {
      isDragging.current = false;
      touchStartDist.current = null;
    };

    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
    };
  }, [dispatch]);

  return (
    <div className="graph-canvas-container" ref={containerRef}>
      <canvas
        ref={canvasRef}
        className="graph-canvas"
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        aria-label="Mathematical graph canvas"
        role="img"
        tabIndex={0}
      />
    </div>
  );
};
