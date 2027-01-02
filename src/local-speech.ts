import { mediaQueue, waitingForMedia } from "./media-queue";
import { File } from "expo-file-system";
import { api } from "./ai-client";
import {
  timedCues,
  transcriptSchema,
  type speechPlan,
  type Cue,
} from "./transcript";

import {
  speechProfile,
  localSegmentOptions,
  needsSpeechWarning,
  type SpeechProfile,
  withSpeechSlot,
  type LocalModel,
} from "./speech-profile";
export function deviceSpeechProfile() {
  try {
    return speechProfile(api?.speechMemory?.());
  } catch {
    return speechProfile();
  }
}

export function localSpeech(...args: Parameters<typeof runLocalSpeech>) {
  return withSpeechSlot(async () => {
    const release = await mediaQueue.acquire(args[3], () =>
      args[4](waitingForMedia),
    );
    if (!release) return;
    try {
      if (args[3]()) return await runLocalSpeech(...args);
    } finally {
      release();
    }
  });
}

async function runLocalSpeech(
  model: LocalModel,
  plan: ReturnType<typeof speechPlan>,
  language: string,
  active: () => boolean,
  update: (value: string, stop?: () => Promise<void>) => void,
  checkMemory: (profile: SpeechProfile, warning: boolean) => Promise<boolean>,
  trial?: { flash: boolean; onLoad: () => void },
) {
  if (!api?.localWav || !api.prepareSpeechModel) throw Error("update");
  const initial = deviceSpeechProfile();
  const warned = needsSpeechWarning(model, initial);
  if (!(await checkMemory(initial, warned)) || !active()) return;
  const name = "Whisper " + model.name;
  const wav = api.localWav;
  const stop = async () => {
    api?.stopModel?.();
  };
  update("Memeriksa " + name + "…", stop);
  let path = await api.prepareSpeechModel(model.id, false);
  if (!path && active()) {
    const label = "Mengunduh " + name + " · " + model.size;
    update(label, stop);
    const timer = setInterval(() => {
      if (!active()) return;
      const pct = api?.modelProgress?.() ?? 0;
      update(
        pct === 100 ? "Memverifikasi " + name + "…" : label + " · " + pct + "%",
        stop,
      );
    }, 500);
    try {
      path = await api.prepareSpeechModel(model.id, true);
    } catch {
      throw Error("download");
    } finally {
      clearInterval(timer);
    }
  }
  if (!active()) return;
  const profile = deviceSpeechProfile();
  const warnAgain = needsSpeechWarning(
    model,
    profile,
    warned ? initial.recommended : undefined,
  );
  if (!(await checkMemory(profile, warnAgain)) || !active()) return;
  trial?.onLoad();
  update("Memuat " + name + "…");
  // Use the package declarations, not its React Native source, for type checking.
  const {
    initWhisper,
  }: typeof import("../node_modules/whisper.rn/lib/typescript/index") = require("whisper.rn/index");
  const context = await initWhisper({
    filePath: path,
    useGpu: false,
    useFlashAttn: trial?.flash ?? false,
  });
  const cues: Cue[] = [];
  let size = 0;
  try {
    for (const [i, part] of plan.parts.entries()) {
      if (!active()) return;
      const label = "Transkripsi lokal · " + (i + 1) + "/" + plan.parts.length;
      update(label, stop);
      const temp = await wav(part.uri, part.start, part.end);
      if (!temp) continue;
      const file = new File("file://" + temp);
      try {
        if (!active()) return;
        const task = context.transcribe(temp, {
          language,
          ...profile.options,
          ...localSegmentOptions,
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
    model: name,
    duration: plan.duration,
    timeline: plan.timeline,
    timing: "segment",
    cues,
  });
}
