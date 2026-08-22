import React from 'react';
import './ControlPanel.css';

interface ControlPanelProps {
  isPaused: boolean;
  isAnimating: boolean;
  onPlay: () => void;
  onPause: () => void;
  onRestart: () => void;
  onCopyLink: () => void;
  linkCopied: boolean;
  currentSpeed: number;
  currentThickness: number;
  onSpeedChange: (speed: number) => void;
  onThicknessChange: (thickness: number) => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  isPaused,
  onPlay,
  onPause,
  onRestart,
  onCopyLink,
  linkCopied,
  currentSpeed,
  currentThickness,
  onSpeedChange,
  onThicknessChange,
}) => {
  return (
    <div className="control-panel">
      <div className="control-panel__header">
        <span className="control-panel__title">ANIMATION</span>
      </div>
      <div className="control-panel__buttons">
        <div className="control-panel__group">
          {isPaused ? (
            <button className="control-panel__btn control-panel__btn--play" onClick={onPlay} aria-label="Play animation" title="Play">
              ▶ PLAY
            </button>
          ) : (
            <button className="control-panel__btn control-panel__btn--pause" onClick={onPause} aria-label="Pause animation" title="Pause">
              ❚❚ PAUSE
            </button>
          )}
          <button className="control-panel__btn" onClick={onRestart} aria-label="Restart animation" title="Restart">
            ↺ RESTART
          </button>
        </div>
      </div>

      {/* Speed slider */}
      <div className="control-panel__slider-section">
        <div className="control-panel__slider-label">
          <span>SPEED</span>
          <span className="control-panel__slider-value">{currentSpeed}</span>
        </div>
        <input
          type="range"
          className="control-panel__slider"
          min={1}
          max={100}
          value={currentSpeed}
          onChange={(e) => onSpeedChange(parseInt(e.target.value, 10))}
          aria-label="Animation speed"
          title={`Speed: ${currentSpeed}`}
        />
        <div className="control-panel__slider-range">
          <span>1</span>
          <span>100</span>
        </div>
      </div>

      {/* Thickness slider */}
      <div className="control-panel__slider-section">
        <div className="control-panel__slider-label">
          <span>THICKNESS</span>
          <span className="control-panel__slider-value">{currentThickness}</span>
        </div>
        <input
          type="range"
          className="control-panel__slider"
          min={1}
          max={10}
          value={currentThickness}
          onChange={(e) => onThicknessChange(parseInt(e.target.value, 10))}
          aria-label="Line thickness"
          title={`Thickness: ${currentThickness}`}
        />
        <div className="control-panel__slider-range">
          <span>1</span>
          <span>10</span>
        </div>
      </div>

      <div className="control-panel__header" style={{ borderTop: '1px solid #333' }}>
        <span className="control-panel__title">SHARE</span>
      </div>
      <div className="control-panel__buttons">
        <button
          className={`control-panel__btn control-panel__btn--share ${linkCopied ? 'control-panel__btn--copied' : ''}`}
          onClick={onCopyLink}
          aria-label="Copy shareable link"
          title="Copy link to clipboard"
        >
          {linkCopied ? '✓ COPIED' : '⧉ COPY LINK'}
        </button>
      </div>
    </div>
  );
};
