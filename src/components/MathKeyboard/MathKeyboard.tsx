import React, { useCallback } from 'react';
import { useGraphStore } from '../../state/graphStore';
import './MathKeyboard.css';

interface KeyDef {
  label: string;
  insert: string;
  /** If true, places cursor between parentheses */
  isFunction?: boolean;
}

const KEYS: KeyDef[][] = [
  [
    { label: 'π', insert: 'π' },
    { label: '√', insert: '√()', isFunction: true },
    { label: '∞', insert: '∞' },
    { label: 'θ', insert: 'θ' },
    { label: 'α', insert: 'α' },
    { label: 'β', insert: 'β' },
    { label: 'γ', insert: 'γ' },
  ],
  [
    { label: '²', insert: '²' },
    { label: '³', insert: '³' },
    { label: '^', insert: '^' },
    { label: '≤', insert: '≤' },
    { label: '≥', insert: '≥' },
    { label: '≠', insert: '≠' },
    { label: '±', insert: '±' },
  ],
  [
    { label: 'sin', insert: 'sin()', isFunction: true },
    { label: 'cos', insert: 'cos()', isFunction: true },
    { label: 'tan', insert: 'tan()', isFunction: true },
    { label: 'log', insert: 'log()', isFunction: true },
    { label: 'ln', insert: 'ln()', isFunction: true },
    { label: 'abs', insert: 'abs()', isFunction: true },
  ],
  [
    { label: '(', insert: '(' },
    { label: ')', insert: ')' },
    { label: '+', insert: '+' },
    { label: '−', insert: '-' },
    { label: '×', insert: '×' },
    { label: '÷', insert: '÷' },
    { label: '=', insert: '=' },
  ],
  [
    { label: 'x', insert: 'x' },
    { label: 't', insert: 't' },
    { label: 'e', insert: 'e' },
    { label: 'exp', insert: 'exp()', isFunction: true },
    { label: 'cbrt', insert: 'cbrt()', isFunction: true },
    { label: 'asin', insert: 'asin()', isFunction: true },
    { label: 'acos', insert: 'acos()', isFunction: true },
  ],
];

export const MathKeyboard: React.FC = () => {
  const { state, dispatch } = useGraphStore();

  const handleKeyPress = useCallback((key: KeyDef) => {
    const focusedId = state.focusedEquationId;
    if (!focusedId) return;

    const eq = state.equations.find(e => e.id === focusedId);
    if (!eq) return;

    const input = document.getElementById(`equation-input-${focusedId}`) as HTMLInputElement | null;
    if (!input) return;

    const start = input.selectionStart ?? eq.rawInput.length;
    const end = input.selectionEnd ?? eq.rawInput.length;
    const before = eq.rawInput.substring(0, start);
    const after = eq.rawInput.substring(end);

    let newValue: string;
    let cursorPos: number;

    if (key.isFunction) {
      // Insert "fn()" and place cursor between parens
      newValue = before + key.insert + after;
      cursorPos = start + key.insert.length - 1; // before the closing paren
    } else {
      newValue = before + key.insert + after;
      cursorPos = start + key.insert.length;
    }

    dispatch({ type: 'SET_EQUATION_INPUT', id: focusedId, rawInput: newValue });

    // Restore focus and cursor position
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(cursorPos, cursorPos);
    });
  }, [state.focusedEquationId, state.equations, dispatch]);

  return (
    <div className="math-keyboard" aria-label="Mathematical keyboard">
      <div className="math-keyboard__header">
        <span className="math-keyboard__title">KEYBOARD</span>
      </div>
      <div className="math-keyboard__grid">
        {KEYS.map((row, rowIdx) => (
          <div className="math-keyboard__row" key={rowIdx}>
            {row.map((key, keyIdx) => (
              <button
                className={`math-keyboard__key ${key.isFunction ? 'math-keyboard__key--fn' : ''}`}
                key={keyIdx}
                onClick={() => handleKeyPress(key)}
                aria-label={`Insert ${key.label}`}
                title={key.insert}
                tabIndex={0}
              >
                {key.label}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
