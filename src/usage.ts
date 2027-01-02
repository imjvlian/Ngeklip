// Only these integer counters can leave the app. No event arguments or identifiers.
export const labels = {
  galleryOk: "Impor galeri",
  analysisOk: "Analisis YouTube",
  localOk: "Transkripsi lokal",
  speechOk: "Transkripsi daring",
  exportOk: "Ekspor video",
  galleryFormat: "Galeri · sumber tidak sesuai",
  galleryFailed: "Galeri · gagal mengimpor",
  analysisLimit: "Analisis · batas permintaan",
  analysisCatalog: "Analisis · katalog model",
  analysisFailed: "Analisis · proses gagal",
  localDownload: "Transkripsi · unduhan model",
  localFailed: "Transkripsi lokal · proses gagal",
  speechFailed: "Transkripsi daring · proses gagal",
  exportStart: "Ekspor · gagal memulai",
  exportFailed: "Ekspor · proses gagal",
} as const;
export type Counter = keyof typeof labels;
export type Totals = Partial<Record<Counter, number>>;
export type Consent = { usageStats: boolean; errorStats: boolean };
export function isSuccess(key: Counter) {
  return key.endsWith("Ok");
}
export function permitted(key: Counter, consent: Consent) {
  return (
    Object.hasOwn(labels, key) &&
    (isSuccess(key) ? consent.usageStats : consent.errorStats) === true
  );
}

export function validateCounts(input: unknown): Totals {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.getPrototypeOf(input) !== Object.prototype
  )
    throw Error("Invalid counts");
  const entries = Object.entries(input);
  if (!entries.length) throw Error("Empty counts");
  for (const [key, n] of entries) {
    if (
      !Object.hasOwn(labels, key) ||
      typeof n !== "number" ||
      !Number.isSafeInteger(n) ||
      n < 1 ||
      n > 100
    )
      throw Error("Invalid count");
  }
  return Object.fromEntries(entries);
}

export function createCounters() {
  let counts: Totals = {};
  let consent: Consent = { usageStats: false, errorStats: false };
  let running: AbortController | undefined;
  return {
    setConsent(next: Consent) {
      if (
        consent.usageStats === next.usageStats &&
        consent.errorStats === next.errorStats
      )
        return;
      consent = { ...next };
      running?.abort();
      for (const key of Object.keys(counts) as Counter[])
        if (!permitted(key, consent)) delete counts[key];
    },
    record(key: Counter) {
      if (permitted(key, consent))
        counts[key] = Math.min(100, (counts[key] ?? 0) + 1);
    },
    snapshot() {
      return { ...counts };
    },
    async flush(send: (counts: Totals, signal: AbortSignal) => Promise<void>) {
      if (running || !Object.keys(counts).length) return;
      const controller = new AbortController();
      running = controller;
      const batch = validateCounts(counts);
      counts = {};
      try {
        await send(batch, controller.signal);
      } catch {
        /* Best effort. Never replay a batch when delivery is uncertain. */
      } finally {
        running = undefined;
      }
    },
  };
}
