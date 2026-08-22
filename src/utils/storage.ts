import { Equation } from '../types/equation';

const HISTORY_KEY = 'ub-trace-history';
const MAX_HISTORY = 50;

export interface HistoryItem {
  id: string;
  rawInput: string;
  color: string;
  speed: number;
  thickness: number;
  timestamp: number;
}

export function loadHistory(): HistoryItem[] {
  try {
    const data = localStorage.getItem(HISTORY_KEY);
    if (!data) return [];
    return JSON.parse(data);
  } catch {
    return [];
  }
}

export function saveToHistory(equation: Equation): HistoryItem[] {
  const history = loadHistory();

  // Don't add duplicates (same rawInput)
  const exists = history.find(h => h.rawInput === equation.rawInput);
  if (exists) {
    // Move to top
    const filtered = history.filter(h => h.rawInput !== equation.rawInput);
    exists.timestamp = Date.now();
    filtered.unshift(exists);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(filtered.slice(0, MAX_HISTORY)));
    return filtered.slice(0, MAX_HISTORY);
  }

  const item: HistoryItem = {
    id: equation.id,
    rawInput: equation.rawInput,
    color: equation.metadata.color,
    speed: equation.metadata.speed,
    thickness: equation.metadata.thickness,
    timestamp: Date.now(),
  };

  history.unshift(item);
  const trimmed = history.slice(0, MAX_HISTORY);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
  return trimmed;
}

export function removeFromHistory(rawInput: string): HistoryItem[] {
  const history = loadHistory();
  const filtered = history.filter(h => h.rawInput !== rawInput);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(filtered));
  return filtered;
}

export function clearHistory(): void {
  localStorage.removeItem(HISTORY_KEY);
}
