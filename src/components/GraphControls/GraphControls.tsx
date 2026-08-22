import React from 'react';
import { useGraphStore } from '../../state/graphStore';
import './GraphControls.css';

export const GraphControls: React.FC = () => {
  const { state, dispatch } = useGraphStore();

  const handleZoomIn = () => {
    const v = state.settings.viewport;
    const cx = (v.xMin + v.xMax) / 2;
    const cy = (v.yMin + v.yMax) / 2;
    const w = (v.xMax - v.xMin) * 0.8;
    const h = (v.yMax - v.yMin) * 0.8;
    dispatch({
      type: 'SET_VIEWPORT',
      viewport: {
        xMin: cx - w / 2,
        xMax: cx + w / 2,
        yMin: cy - h / 2,
        yMax: cy + h / 2,
      },
    });
  };

  const handleZoomOut = () => {
    const v = state.settings.viewport;
    const cx = (v.xMin + v.xMax) / 2;
    const cy = (v.yMin + v.yMax) / 2;
    const w = (v.xMax - v.xMin) * 1.25;
    const h = (v.yMax - v.yMin) * 1.25;
    dispatch({
      type: 'SET_VIEWPORT',
      viewport: {
        xMin: cx - w / 2,
        xMax: cx + w / 2,
        yMin: cy - h / 2,
        yMax: cy + h / 2,
      },
    });
  };

  const handleReset = () => {
    dispatch({ type: 'RESET_VIEWPORT' });
  };

  const handleFit = () => {
    // Fit tries to show the default range but could be smarter
    dispatch({ type: 'RESET_VIEWPORT' });
  };

  return (
    <div className="graph-controls">
      <div className="graph-controls__header">
        <span className="graph-controls__title">GRAPH</span>
      </div>
      <div className="graph-controls__buttons">
        <div className="graph-controls__group">
          <button className="graph-controls__btn" onClick={handleZoomIn} aria-label="Zoom in" title="Zoom in">
            +
          </button>
          <button className="graph-controls__btn" onClick={handleZoomOut} aria-label="Zoom out" title="Zoom out">
            −
          </button>
          <button className="graph-controls__btn" onClick={handleReset} aria-label="Reset view" title="Reset view">
            RESET
          </button>
          <button className="graph-controls__btn" onClick={handleFit} aria-label="Fit graph" title="Fit to default">
            FIT
          </button>
        </div>
        <div className="graph-controls__group">
          <button
            className={`graph-controls__btn ${state.settings.grid.visible ? 'graph-controls__btn--active' : ''}`}
            onClick={() => dispatch({ type: 'TOGGLE_GRID' })}
            aria-label="Toggle grid"
            title="Grid"
          >
            GRID
          </button>
          <button
            className={`graph-controls__btn ${state.settings.axes.visible ? 'graph-controls__btn--active' : ''}`}
            onClick={() => dispatch({ type: 'TOGGLE_AXES' })}
            aria-label="Toggle axes"
            title="Axes"
          >
            AXES
          </button>
          <button
            className={`graph-controls__btn ${state.settings.axes.showLabels ? 'graph-controls__btn--active' : ''}`}
            onClick={() => dispatch({ type: 'TOGGLE_LABELS' })}
            aria-label="Toggle labels"
            title="Labels"
          >
            LABELS
          </button>
        </div>
      </div>
      <div className="graph-controls__viewport-info">
        <span>
          x: [{state.settings.viewport.xMin.toFixed(1)}, {state.settings.viewport.xMax.toFixed(1)}]
        </span>
        <span>
          y: [{state.settings.viewport.yMin.toFixed(1)}, {state.settings.viewport.yMax.toFixed(1)}]
        </span>
      </div>
    </div>
  );
};
