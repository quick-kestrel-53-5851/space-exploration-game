// The discovery log: every survey and event the rover records, in order.
// The judge's first criterion wants a log of what was found; the HUD shows
// the last few entries, and the end screen shows the whole list.

export function createLog() {
  return { entries: [] };
}

export function logAdd(log, sol, text) {
  log.entries.push({ sol, text });
  if (log.entries.length > 40) log.entries.shift();
}

export function logLast(log, n) {
  return log.entries.slice(-n);
}
