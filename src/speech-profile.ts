export const localModels = [
  { id: "large-v3-q5_0", name: "Large V3", size: "1,08 GB" },
  { id: "small-q5_1", name: "Small", size: "190 MB" },
  { id: "tiny-q5_1", name: "Tiny", size: "32 MB" },
] as const;
export type LocalModel = (typeof localModels)[number];

export type SpeechMemory = {
  totalMiB: number;
  availableMiB: number;
  low: boolean;
};

// Headroom is a scheduling hint, not a guarantee that a particular model fits.
export function speechProfile(memory?: SpeechMemory) {
  const [large, small, tiny] = localModels;
  const total = memory?.totalMiB ?? 0;
  const free = memory?.availableMiB ?? 0;
  const constrained = !total || total <= 4608 || free < 1024 || memory?.low;
  const balanced = !constrained && (total <= 6656 || free < 2560);
  return {
    recommended: constrained ? tiny : balanced ? small : large,
    options: {
      maxThreads: constrained || balanced ? 2 : 3,
      nProcessors: 1,
      // Bound decoder caches when Whisper retries an uncertain segment.
      bestOf: constrained ? 1 : balanced ? 2 : 5,
    },
  };
}

let running = false;
export async function withSpeechSlot<T>(run: () => Promise<T>) {
  if (running) throw Error("localBusy");
  running = true;
  try {
    return await run();
  } finally {
    running = false;
  }
}
