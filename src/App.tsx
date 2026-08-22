import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGraphStore } from './state/graphStore';
import { GraphProvider } from './state/GraphProvider';
import { Header } from './components/Header/Header';
import { EquationEditor } from './components/EquationEditor/EquationEditor';
import { MathKeyboard } from './components/MathKeyboard/MathKeyboard';
import { GraphCanvas } from './components/GraphCanvas/GraphCanvas';
import { GraphControls } from './components/GraphControls/GraphControls';
import { ControlPanel } from './components/ControlPanel/ControlPanel';
import { HistoryPanel } from './components/HistoryPanel/HistoryPanel';
import { AnimationEngine } from './graph/animation';
import { parseUnifiedInput, readInputMetadata, updateInputMetadata } from './parser/equationParser';
import { saveToHistory } from './utils/storage';
import { generateShareUrl, readShareFromUrl } from './utils/sharing';
import { createEquation } from './types/equation';

const AppContent: React.FC = () => {
  const { state, dispatch } = useGraphStore();
  const animationEngine = useRef<AnimationEngine | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const [liveMode, setLiveMode] = useState(false);

  // Initialize animation engine
  useEffect(() => {
    animationEngine.current = new AnimationEngine((id, progress, done) => {
      dispatch({ type: 'SET_EQUATION_PROGRESS', id, progress, isAnimating: !done });
    });

    return () => {
      animationEngine.current?.destroy();
    };
  }, [dispatch]);

  // Load shared state from URL on mount
  useEffect(() => {
    const shared = readShareFromUrl();
    if (shared) {
      const equations = shared.equations.map((eq, idx) => {
        const created = createEquation(`eq-shared-${idx}`, eq.raw, idx);
        created.metadata.color = eq.color;
        created.metadata.speed = eq.speed;
        created.metadata.thickness = eq.thickness;
        created.visible = eq.visible;
        return created;
      });

      if (equations.length > 0) {
        dispatch({ type: 'LOAD_EQUATIONS', equations });
        dispatch({ type: 'SET_VIEWPORT', viewport: shared.viewport });

        setTimeout(() => {
          equations.forEach(eq => {
            if (eq.rawInput.trim()) {
              handlePlotById(eq.id, eq.rawInput, eq.metadata.speed);
            }
          });
        }, 100);
      }

      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Shared plot logic
  const handlePlotById = useCallback((id: string, rawInput: string, defaultSpeed: number) => {
    const eq = state.equations.find(e => e.id === id);
    const defaults = eq?.metadata ?? { color: '#e06c50', speed: defaultSpeed, thickness: 2 };

    const result = parseUnifiedInput(rawInput, defaults);

    if (result.errors.length > 0) {
      dispatch({ type: 'SET_EQUATION_ERROR', id, error: result.errors.join('; ') });
      return;
    }

    if (result.definitions.length === 0) {
      dispatch({ type: 'SET_EQUATION_ERROR', id, error: null });
      return;
    }

    dispatch({ type: 'SET_EQUATION_ERROR', id, error: null });

    // Commit rawInput → plottedInput so GraphCanvas picks it up
    dispatch({ type: 'PLOT_EQUATION', id });

    const speed = result.definitions[0].speed;
    dispatch({ type: 'SET_EQUATION_PROGRESS', id, progress: 0, isAnimating: true });
    animationEngine.current?.startAnimation(id, speed);
    setIsPaused(false);

    if (eq) {
      saveToHistory(eq);
      setHistoryRefresh(prev => prev + 1);
    }
  }, [state.equations, dispatch]);

  const handlePlot = useCallback((id: string) => {
    const eq = state.equations.find(e => e.id === id);
    if (!eq || !eq.rawInput.trim()) return;
    handlePlotById(id, eq.rawInput, eq.metadata.speed);
  }, [state.equations, handlePlotById]);

  // Animation controls
  const handlePlay = useCallback(() => {
    animationEngine.current?.resume();
    setIsPaused(false);
  }, []);

  const handlePause = useCallback(() => {
    animationEngine.current?.pause();
    setIsPaused(true);
  }, []);

  const handleRestart = useCallback(() => {
    state.equations.forEach(eq => {
      if (eq.rawInput.trim()) {
        const result = parseUnifiedInput(eq.rawInput, eq.metadata);
        if (result.definitions.length > 0) {
          const speed = result.definitions[0].speed;
          dispatch({ type: 'SET_EQUATION_PROGRESS', id: eq.id, progress: 0, isAnimating: true });
          animationEngine.current?.restartAnimation(eq.id, speed);
        }
      }
    });
    setIsPaused(false);
  }, [state.equations, dispatch]);

  // ── Slider state from focused equation ───────────────────────
  const focusedEq = useMemo(() => {
    return state.equations.find(e => e.id === state.focusedEquationId) ?? state.equations[0];
  }, [state.equations, state.focusedEquationId]);

  const currentMeta = useMemo(() => {
    if (!focusedEq) return { speed: 50, thickness: 2 };
    return readInputMetadata(focusedEq.rawInput, focusedEq.metadata);
  }, [focusedEq]);

  const handleSpeedChange = useCallback((newSpeed: number) => {
    if (!focusedEq) return;
    const updated = updateInputMetadata(focusedEq.rawInput, newSpeed, currentMeta.thickness);
    dispatch({ type: 'SET_EQUATION_INPUT', id: focusedEq.id, rawInput: updated });
  }, [focusedEq, currentMeta.thickness, dispatch]);

  const handleThicknessChange = useCallback((newThickness: number) => {
    if (!focusedEq) return;
    const updated = updateInputMetadata(focusedEq.rawInput, currentMeta.speed, newThickness);
    dispatch({ type: 'SET_EQUATION_INPUT', id: focusedEq.id, rawInput: updated });
  }, [focusedEq, currentMeta.speed, dispatch]);

  // Copy shareable link
  const handleCopyLink = useCallback(async () => {
    const url = generateShareUrl(state.equations, state.settings.viewport);
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    }
  }, [state.equations, state.settings.viewport]);

  // Restore from history
  const handleRestoreHistory = useCallback((rawInput: string) => {
    const focusedId = state.focusedEquationId || state.equations[0]?.id;
    if (!focusedId) return;

    dispatch({ type: 'SET_EQUATION_INPUT', id: focusedId, rawInput });

    setTimeout(() => {
      handlePlotById(focusedId, rawInput, state.equations.find(e => e.id === focusedId)?.metadata.speed ?? 50);
    }, 50);
  }, [state.focusedEquationId, state.equations, dispatch, handlePlotById]);

  return (
    <div className="app">
      <Header />
      <main className="app__workspace">
        <aside className="app__sidebar">
          <div className="app__sidebar-scroll">
            <EquationEditor onPlot={handlePlot} liveMode={liveMode} onToggleLiveMode={() => setLiveMode(prev => !prev)} />
            <MathKeyboard />
            <ControlPanel
              isPaused={isPaused}
              isAnimating={state.globalAnimating}
              onPlay={handlePlay}
              onPause={handlePause}
              onRestart={handleRestart}
              onCopyLink={handleCopyLink}
              linkCopied={linkCopied}
              currentSpeed={currentMeta.speed}
              currentThickness={currentMeta.thickness}
              onSpeedChange={handleSpeedChange}
              onThicknessChange={handleThicknessChange}
            />
            <GraphControls />
            <HistoryPanel
              onRestore={handleRestoreHistory}
              refreshTrigger={historyRefresh}
            />
          </div>
        </aside>
        <section className="app__graph">
          <GraphCanvas />
        </section>
      </main>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <GraphProvider>
      <AppContent />
    </GraphProvider>
  );
};

export default App;
