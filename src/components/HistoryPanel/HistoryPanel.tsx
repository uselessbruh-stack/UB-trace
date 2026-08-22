import React, { useState, useEffect } from 'react';
import { loadHistory, removeFromHistory, HistoryItem } from '../../utils/storage';
import './HistoryPanel.css';

interface HistoryPanelProps {
  onRestore: (rawInput: string) => void;
  refreshTrigger: number; // increment to force refresh
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({ onRestore, refreshTrigger }) => {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    setHistory(loadHistory());
  }, [refreshTrigger]);

  const handleRemove = (rawInput: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = removeFromHistory(rawInput);
    setHistory(updated);
  };

  return (
    <div className="history-panel">
      <button
        className="history-panel__toggle"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label="Toggle equation history"
      >
        <span className="history-panel__title">HISTORY</span>
        <span className="history-panel__count">{history.length}</span>
        <span className="history-panel__arrow">{isOpen ? '▾' : '▸'}</span>
      </button>

      {isOpen && (
        <div className="history-panel__list">
          {history.length === 0 ? (
            <div className="history-panel__empty">No history yet</div>
          ) : (
            history.map((item, idx) => (
              <div
                className="history-panel__item"
                key={`${item.rawInput}-${idx}`}
                onClick={() => onRestore(item.rawInput)}
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onRestore(item.rawInput)}
                role="button"
                aria-label={`Restore equation: ${item.rawInput}`}
              >
                <div className="history-panel__item-expr">
                  <span
                    className="history-panel__item-color"
                    style={{ backgroundColor: item.color }}
                  />
                  y = {item.rawInput}
                </div>
                <div className="history-panel__item-meta">
                  SPD {item.speed} · WTH {item.thickness}
                </div>
                <button
                  className="history-panel__item-remove"
                  onClick={(e) => handleRemove(item.rawInput, e)}
                  aria-label={`Remove ${item.rawInput} from history`}
                  title="Remove"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
