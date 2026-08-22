import React, { useRef, useEffect, useCallback } from 'react';
import { useGraphStore } from '../../state/graphStore';
import './EquationEditor.css';

interface EquationRowProps {
  equationId: string;
  index: number;
  onPlot: (id: string) => void;
  liveMode: boolean;
}

const EquationRow: React.FC<EquationRowProps> = ({ equationId, index, onPlot, liveMode }) => {
  const { state, dispatch } = useGraphStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const eq = state.equations.find(e => e.id === equationId);

  if (!eq) return null;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    dispatch({ type: 'SET_EQUATION_INPUT', id: equationId, rawInput: value });

    if (eq.error) {
      dispatch({ type: 'SET_EQUATION_ERROR', id: equationId, error: null });
    }

    // Live mode: auto-plot after a short debounce
    if (liveMode && value.trim()) {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        onPlot(equationId);
      }, 400);
    }
  };

  // Clean up debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      onPlot(equationId);
    }
  };

  const handleFocus = () => {
    dispatch({ type: 'SET_FOCUSED_EQUATION', id: equationId });
  };

  const handleToggleVisible = () => {
    dispatch({ type: 'SET_EQUATION_VISIBLE', id: equationId, visible: !eq.visible });
  };

  const handleRemove = () => {
    dispatch({ type: 'REMOVE_EQUATION', id: equationId });
  };

  const handleColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    dispatch({ type: 'SET_EQUATION_COLOR', id: equationId, color: e.target.value });
  };

  const hasParametric = /x\s*\(\s*t\s*\)\s*=/i.test(eq.rawInput);
  const hasPolar = /^\s*r\s*(?:\(\s*(?:t|theta|θ)\s*\))?\s*=/i.test(eq.rawInput.split(',')[0]);
  const hasPipe = eq.rawInput.includes('|');

  // Implicit: contains =0 and both x and y as variables
  const exprPart = eq.rawInput.split(',')[0] || '';
  const hasImplicit = /=\s*0\s*$/.test(exprPart) && /\bx\b/.test(exprPart) && /\by\b/.test(exprPart);

  const getModeBadge = () => {
    if (hasPipe) return 'MULTI';
    if (hasPolar) return 'POLAR';
    if (hasParametric) return 'PARAMETRIC';
    if (hasImplicit) return 'IMPLICIT';
    return 'CARTESIAN';
  };
  const modeBadge = getModeBadge();

  const getBadgeClass = () => {
    if (hasParametric) return 'equation-row__mode-badge--parametric';
    if (hasPolar) return 'equation-row__mode-badge--polar';
    if (hasImplicit) return 'equation-row__mode-badge--implicit';
    if (hasPipe) return 'equation-row__mode-badge--multi';
    return '';
  };

  return (
    <div
      className={`equation-row ${state.focusedEquationId === equationId ? 'equation-row--focused' : ''}`}
      data-equation-id={equationId}
    >
      <div className="equation-row__header">
        <div className="equation-row__label-group">
          <span className="equation-row__index">
            {hasPipe ? (
              <>G<sub>{index + 1}</sub></>
            ) : hasPolar ? (
              <>r<sub>{index + 1}</sub>(θ)</>
            ) : hasParametric ? (
              <>P<sub>{index + 1}</sub>(t)</>
            ) : hasImplicit ? (
              <>F<sub>{index + 1}</sub>(x,y)</>
            ) : (
              <>f<sub>{index + 1}</sub>(x)</>
            )}
          </span>
          {eq.rawInput.trim() && (
            <span className={`equation-row__mode-badge ${getBadgeClass()}`}>
              {modeBadge}
            </span>
          )}
        </div>
        <div className="equation-row__actions">
          <input
            type="color"
            className="equation-row__color-picker"
            value={eq.metadata.color}
            onChange={handleColorChange}
            aria-label={`Default color for equation ${index + 1}`}
            title="Default curve color"
          />
          <button
            className={`equation-row__btn ${eq.visible ? '' : 'equation-row__btn--off'}`}
            onClick={handleToggleVisible}
            aria-label={eq.visible ? 'Hide' : 'Show'}
            title={eq.visible ? 'Hide' : 'Show'}
          >
            {eq.visible ? '◉' : '◯'}
          </button>
          {state.equations.length > 1 && (
            <button
              className="equation-row__btn equation-row__btn--remove"
              onClick={handleRemove}
              aria-label={`Remove equation ${index + 1}`}
              title="Remove"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="equation-row__input-wrap">
        <input
          ref={inputRef}
          type="text"
          className="equation-row__input equation-row__input--full"
          value={eq.rawInput}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          placeholder="y=sin(x),red,50,3  or  x(t)=cos(t);y(t)=sin(t)"
          spellCheck={false}
          autoComplete="off"
          aria-label={`Equation ${index + 1} input`}
          id={`equation-input-${equationId}`}
        />
        {!liveMode && (
          <button
            className="equation-row__plot-btn"
            onClick={() => onPlot(equationId)}
            aria-label={`Plot equation ${index + 1}`}
            title="Plot (Enter)"
          >
            PLOT
          </button>
        )}
      </div>

      {eq.error && (
        <div className="equation-row__error" role="alert">
          {eq.error}
        </div>
      )}

      {eq.isAnimating && (
        <div className="equation-row__progress">
          <div
            className="equation-row__progress-bar"
            style={{
              width: `${eq.animationProgress * 100}%`,
              backgroundColor: eq.metadata.color,
            }}
          />
        </div>
      )}
    </div>
  );
};

interface EquationEditorProps {
  onPlot: (id: string) => void;
  liveMode: boolean;
  onToggleLiveMode: () => void;
}

export const EquationEditor: React.FC<EquationEditorProps> = ({ onPlot, liveMode, onToggleLiveMode }) => {
  const { state, dispatch } = useGraphStore();

  const handleAddEquation = () => {
    dispatch({ type: 'ADD_EQUATION' });
  };

  return (
    <div className="equation-editor">
      <div className="equation-editor__header">
        <span className="equation-editor__title">EQUATIONS</span>
        <div className="equation-editor__header-actions">
          <label className="equation-editor__live-toggle" title={liveMode ? 'Live: plots as you type' : 'Manual: click PLOT to render'}>
            <input
              type="checkbox"
              checked={liveMode}
              onChange={onToggleLiveMode}
              className="equation-editor__live-checkbox"
              aria-label="Toggle live plotting mode"
            />
            <span className="equation-editor__live-track">
              <span className="equation-editor__live-thumb" />
            </span>
            <span className="equation-editor__live-label">{liveMode ? 'LIVE' : 'MANUAL'}</span>
          </label>
          <button
            className="equation-editor__add-btn"
            onClick={handleAddEquation}
            aria-label="Add new equation"
            title="Add equation"
          >
            + ADD
          </button>
        </div>
      </div>
      <div className="equation-editor__list">
        {state.equations.map((eq, idx) => (
          <EquationRow
            key={eq.id}
            equationId={eq.id}
            index={idx}
            onPlot={onPlot}
            liveMode={liveMode}
          />
        ))}
      </div>
    </div>
  );
};
