// Kestrel's Reach — the discovery log: every find the survey records,
// timestamped in mission sols, newest first, capped so the panel stays readable.

export class DiscoveryLog {
  constructor() {
    this.entries = [];
    this.maxEntries = 14;
  }

  /** Add an entry; returns the entry. kind drives the panel icon. */
  add(kind, title, detail, sol) {
    const entry = {
      kind, // 'scan' | 'survey' | 'mine' | 'dock' | 'event' | 'danger'
      title,
      detail,
      sol,
      at: performance.now(),
    };
    this.entries.unshift(entry);
    if (this.entries.length > this.maxEntries) this.entries.length = this.maxEntries;
    return entry;
  }

  get count() {
    return this.entries.length;
  }

  /** How many planets have a completed survey entry. */
  get surveys() {
    return this.entries.filter((e) => e.kind === 'survey').length;
  }
}

/** Format mission time as a sol clock: SOL 3 · 14:22. */
export function formatSol(tSeconds) {
  const sol = Math.floor(tSeconds / 90) + 1;
  const within = tSeconds % 90;
  const hh = Math.floor(within / 3.75);
  const mm = Math.floor((within % 3.75) * 16);
  const pad = (n) => String(n).padStart(2, '0');
  return `SOL ${sol} · ${pad(hh)}:${pad(mm)}`;
}
