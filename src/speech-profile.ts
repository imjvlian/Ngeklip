// whisper.rn wraps at token boundaries when maxLen is positive. A token
// can be only part of a word. Let buildSubtitles wrap the original segments.
export const localSegmentOptions = {
  maxLen: 0,
  tokenTimestamps: true,
} as const;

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
  const total = memory?.totalMiB || 0;
  const free = memory?.availableMiB || 0;
  const constrained = !total || total <= 4608 || free < 1024 || memory?.low;
  // Android reports usable RAM. Leave room for hardware reservations on
  // 12 GB phones, and avoid recommending Large on the tested 8 GB class.
  const balanced = !constrained && (total < 10240 || free < 4096);
  return {
    availableMiB: free > 0 ? free : undefined,
    recommended: constrained ? tiny : balanced ? small : large,
    options: {
      maxThreads: constrained || balanced ? 2 : 3,
      nProcessors: 1,
      // Bound decoder caches when Whisper retries an uncertain segment.
      bestOf: constrained ? 1 : balanced ? 2 : 5,
    },
  };
}

export type SpeechProfile = ReturnType<typeof speechProfile>;

// Acknowledgement lasts for one attempt. If the recommendation drops again
// during a download, the previous warning no longer covers the new risk.
export function needsSpeechWarning(
  selected: LocalModel,
  profile: SpeechProfile,
  acknowledged?: LocalModel,
) {
  const rank = (model: LocalModel) =>
    localModels.findIndex((item) => item.id === model.id);
  return rank(acknowledged ?? selected) < rank(profile.recommended);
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
