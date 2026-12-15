import { deserializeMatch, serializeMatch } from '../domain/matchEngine';
import type { MatchState } from '../domain/types';

const STORAGE_KEY = 'sanrio_jurassic_race_autosave_v1';

export function saveMatchState(state: MatchState): void {
  try {
    if (state.status === 'finished') {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }
    localStorage.setItem(STORAGE_KEY, serializeMatch(state));
  } catch {
    // Ignore quota or private-mode errors gracefully
  }
}

export function loadSavedMatchState(): MatchState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return deserializeMatch(raw);
  } catch {
    return null;
  }
}

export function clearSavedMatchState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
