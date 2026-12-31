import { File } from "expo-file-system";
import { api } from "./ai-client";
import {
  timedCues,
  transcriptSchema,
  type speechPlan,
  type Cue,
} from "./transcript";

export async function localSpeech(
  plan: ReturnType<typeof speechPlan>,
  language: string,
  active: () => boolean,
  update: (value: string, stop?: () => Promise<void>) => void,
) {
  if (!api?.localWav || !api.speechModel) throw Error("update");
  const wav = api.localWav;
  let path = await api.speechModel(false);
  if (!path && active()) {
    update("Mengunduh Whisper Tiny · 32 MB");
    try {
      path = await api.speechModel(true);
    } catch {
      throw Error("download");
    }
  }
  if (!active()) return;
  update("Memuat Whisper Tiny…");
  // Use the package declarations, not its React Native source, for type checking.
  const {
    initWhisper,
  }: typeof import("../node_modules/whisper.rn/lib/typescript/index") = require("whisper.rn/index");
  const context = await initWhisper({ filePath: path, useGpu: false });
  const cues: Cue[] = [];
  let size = 0;
  try {
    for (const [i, part] of plan.parts.entries()) {
      if (!active()) return;
      const label = "Transkripsi lokal · " + (i + 1) + "/" + plan.parts.length;
      update(label);
      const temp = await wav(part.uri, part.start, part.end);
      if (!temp) continue;
      const file = new File("file://" + temp);
      try {
        if (!active()) return;
        const task = context.transcribe(temp, {
          language,
          maxThreads: 3,
          maxLen: 48,
          tokenTimestamps: true,
          translate: false,
        });
        update(label, task.stop);
        const result = await task.promise;
        if (!active() || result.isAborted) return;
        const rows = result.segments
          .map((seg) => ({
            start: Math.round(seg.t0 * 10),
            end: Math.min(part.end - part.start, Math.round(seg.t1 * 10)),
            text: seg.text.trim(),
          }))
          .filter((r) => r.text && r.start >= 0 && r.end > r.start);
        const batch = timedCues(part, rows);
        size += JSON.stringify(batch).length;
        if (size > 550000 || cues.length + batch.length > 40000)
          throw Error("large");
        cues.push(...batch);
      } finally {
        if (file.exists) file.delete();
      }
    }
  } finally {
    await context.release();
  }
  if (!cues.length) throw Error("silent");
  return transcriptSchema.parse({
    provider: "Lokal",
    model: "Whisper Tiny",
    duration: plan.duration,
    timeline: plan.timeline,
    timing: "segment",
    cues,
  });
}
