const RECORD_KEY = 'keyboard-warrior:record';
const MUTE_KEY = 'keyboard-warrior:muted';

export function getRecord(): number {
  try {
    const value = Number(localStorage.getItem(RECORD_KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

export function saveRecord(score: number): number {
  const record = Math.max(getRecord(), score);
  try {
    localStorage.setItem(RECORD_KEY, String(record));
  } catch {
    /* Penyimpanan dapat diblokir browser. */
  }
  return record;
}

export function getMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, String(muted));
  } catch {
    /* Audio tetap dapat digunakan tanpa penyimpanan. */
  }
}
