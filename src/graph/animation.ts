/**
 * Animation engine for progressive graph drawing.
 * Uses requestAnimationFrame, fully decoupled from React.
 */

export type AnimationCallback = (
  equationId: string,
  progress: number,
  done: boolean,
) => void;

interface AnimatingEquation {
  id: string;
  speed: number;       // 1–100
  startTime: number;
  progress: number;    // 0–1
  paused: boolean;
  pausedAt: number;    // progress when paused
}

/**
 * Maps speed 1–100 to animation duration in milliseconds.
 *
 * Uses exponential interpolation between max and min durations:
 *   speed 1   → 30 000 ms  (30 s)
 *   speed 10  → ~15 000 ms (15 s)
 *   speed 30  → ~6 200 ms  (≈6 s)
 *   speed 50  → ~3 400 ms  (≈3.4 s)
 *   speed 70  → ~1 900 ms  (≈2 s)
 *   speed 100 → 1 000 ms   (1 s)
 *
 * Even speed 100 takes a full second so the animation is always visible.
 */
function speedToDuration(speed: number): number {
  const clamped = Math.max(1, Math.min(100, speed));
  const maxDuration = 30000; // speed 1
  const minDuration = 1000;  // speed 100
  return maxDuration * Math.pow(minDuration / maxDuration, (clamped - 1) / 99);
}

export class AnimationEngine {
  private animations: Map<string, AnimatingEquation> = new Map();
  private rafId: number | null = null;
  private callback: AnimationCallback;
  private globalPaused: boolean = false;

  constructor(callback: AnimationCallback) {
    this.callback = callback;
  }

  /** Start animating an equation */
  startAnimation(id: string, speed: number) {
    this.animations.set(id, {
      id,
      speed,
      startTime: performance.now(),
      progress: 0,
      paused: false,
      pausedAt: 0,
    });

    if (!this.rafId) {
      this.tick();
    }
  }

  /** Restart animation for an equation */
  restartAnimation(id: string, speed?: number) {
    const existing = this.animations.get(id);
    this.animations.set(id, {
      id,
      speed: speed ?? existing?.speed ?? 50,
      startTime: performance.now(),
      progress: 0,
      paused: this.globalPaused,
      pausedAt: 0,
    });
    this.callback(id, 0, false);

    if (!this.rafId && !this.globalPaused) {
      this.tick();
    }
  }

  /** Remove an equation from animation tracking */
  removeAnimation(id: string) {
    this.animations.delete(id);
  }

  /** Global pause */
  pause() {
    this.globalPaused = true;
    for (const anim of this.animations.values()) {
      if (!anim.paused) {
        anim.paused = true;
        anim.pausedAt = anim.progress;
      }
    }
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  /** Global resume */
  resume() {
    this.globalPaused = false;
    const now = performance.now();
    for (const anim of this.animations.values()) {
      if (anim.paused && anim.progress < 1) {
        anim.paused = false;
        // Adjust startTime so progress continues from where it was
        const duration = speedToDuration(anim.speed);
        anim.startTime = now - anim.pausedAt * duration;
      }
    }

    if (!this.rafId) {
      this.tick();
    }
  }

  /** Global restart */
  restartAll() {
    const now = performance.now();
    for (const anim of this.animations.values()) {
      anim.startTime = now;
      anim.progress = 0;
      anim.paused = false;
      anim.pausedAt = 0;
      this.callback(anim.id, 0, false);
    }
    this.globalPaused = false;
    if (!this.rafId) {
      this.tick();
    }
  }

  get isPaused(): boolean {
    return this.globalPaused;
  }

  get hasActiveAnimations(): boolean {
    for (const anim of this.animations.values()) {
      if (anim.progress < 1 && !anim.paused) return true;
    }
    return false;
  }

  /** Set an equation's progress to 1 (fully drawn) without animating */
  setComplete(id: string) {
    const anim = this.animations.get(id);
    if (anim) {
      anim.progress = 1;
      anim.paused = true;
      this.callback(id, 1, true);
    }
  }

  private tick = () => {
    const now = performance.now();
    let anyActive = false;

    for (const anim of this.animations.values()) {
      if (anim.paused || anim.progress >= 1) continue;

      const duration = speedToDuration(anim.speed);
      const elapsed = now - anim.startTime;
      anim.progress = Math.min(1, elapsed / duration);

      this.callback(anim.id, anim.progress, anim.progress >= 1);

      if (anim.progress < 1) {
        anyActive = true;
      }
    }

    if (anyActive) {
      this.rafId = requestAnimationFrame(this.tick);
    } else {
      this.rafId = null;
    }
  };

  destroy() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.animations.clear();
  }
}
