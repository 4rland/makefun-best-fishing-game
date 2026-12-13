// save.js — what the boat remembers between days.
//
// One small record in the browser's own storage: the coin tin, the gear bought, the best day
// so far and the last day's page. Some sandboxes refuse storage outright, so every call is
// guarded and a refused read is the same as a first morning.

const KEY = 'kelong-biru/day-v1';

export function loadSave() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    return data;
  } catch {
    return null;
  }
}

export function writeSave(data) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearSave() {
  try {
    globalThis.localStorage?.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}

/** Keep the best day by coin value, and the gear tin as it stands. */
export function recordDay(prev, day, tackle) {
  const best =
    prev && prev.best && prev.best.value >= day.value
      ? prev.best
      : { value: day.value, catches: day.catches, hour: day.hour };
  const next = {
    tackle: tackle.toJSON(),
    best,
    last: { value: day.value, catches: day.catches, entries: day.entries.slice(-40) },
  };
  writeSave(next);
  return next;
}
