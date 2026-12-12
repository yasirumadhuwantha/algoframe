type Preference = 'theme' | 'lesson' | 'stateCollapsed' | 'quickStartDismissed' | 'canvasHintDismissed' | 'diagnostics';

export function readPreference(name: Preference): string | null {
  try { return localStorage.getItem(`algoframe.${name}`); }
  catch { return null; }
}

export function writePreference(name: Preference, value: string): void {
  try { localStorage.setItem(`algoframe.${name}`, value); }
  catch { /* Preferences are optional when browser storage is unavailable. */ }
}
