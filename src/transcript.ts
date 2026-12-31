import type { ModelChoice } from "./model-preferences";
import { nvidiaId, openCodeId } from "./ai-models.ts";
import { momentDestination, analysisSchema } from "./moments.ts";
import { z } from "zod";
import type { ProjectDocument } from "./clip";
import { sections, clipDuration } from "./timeline.ts";
import { speedMap } from "./speed.ts";
import { workspaceBase, estimateCost, type Model } from "./ai-models.ts";

const cue = z.tuple([
  z.int().nonnegative(),
  z.int().positive(),
  z.string().trim().min(1).max(4096),
]);
export type Cue = z.infer<typeof cue>;
export const transcriptSchema = z
  .object({
    provider: z.string().min(1).max(270),
    model: z.string().min(1).max(192),
    timeline: z.string().max(16000),
    duration: z.int().positive(),
    timing: z.enum(["word", "segment", "mixed"]).optional(),
    analysis: analysisSchema.optional(),
    cues: z.array(cue).min(1).max(40000),
  })
  .refine(
    (t) =>
      (!t.analysis ||
        t.analysis.items.every(
          (m) =>
            m.end <= t.duration &&
            t.cues.some((c) => c[0] === m.start) &&
            t.cues.some((c) => c[1] === m.end),
        )) &&
      t.cues.every(
        ([start, end], i) =>
          start < end && end <= t.duration && (!i || start >= t.cues[i - 1][0]),
      ),
  );
export type Transcript = z.infer<typeof transcriptSchema>;
export type SpeechPart = {
  uri: string;
  start: number;
  end: number;
  offset: number;
  sourceOffset: number;
  length: number;
  speed: ProjectDocument["speed"];
};

export function speechPlan(
  doc: ProjectDocument,
  audioChat: boolean | "local" = false,
) {
  const windowMs = audioChat === "local" ? 28000 : audioChat ? 20000 : 60000;
  const parts: SpeechPart[] = [];
  let offset = 0,
    ms = 0;
  const sources = [
    {
      uri: doc.uri,
      speed: doc.speed,
      length: clipDuration(doc),
      ranges: sections(doc),
    },
    ...(doc.clips ?? []).map((c) => ({
      uri: c.uri,
      speed: c.speed,
      length: c.end - c.start,
      ranges: [{ start: c.start, end: c.end }],
    })),
  ];
  for (const source of sources) {
    let sourceOffset = 0;
    for (const { start, end } of source.ranges) {
      const count = Math.ceil((end - start) / windowMs);
      if (count + parts.length > 4096) throw new RangeError();
      for (let i = 0; i < count; i++) {
        const from = start + Math.floor(((end - start) * i) / count);
        const to = start + Math.floor(((end - start) * (i + 1)) / count);
        parts.push({
          uri: source.uri,
          start: from,
          end: to,
          offset,
          sourceOffset: sourceOffset + from - start,
          length: source.length,
          speed: source.speed,
        });
      }
      sourceOffset += end - start;
    }
    offset += speedMap(source.length, source.speed).duration;
    ms += source.length;
  }
  return {
    parts,
    duration: offset,
    ms,
    timeline: JSON.stringify(
      sources.map((s) => [
        s.uri,
        s.speed ?? 1,
        s.ranges.map((r) => [r.start, r.end]),
      ]),
    ),
  };
}
export function speechEstimate(
  provider: string,
  model: Model,
  parts: SpeechPart[],
) {
  let total = 0;
  for (const p of parts) {
    const amount = estimateCost(
      provider,
      model,
      "transcription",
      (p.end - p.start) / 1000,
      0,
      0,
    );
    if (amount === null) return null;
    total += amount;
  }
  return total;
}
const response = z
  .array(
    z.object({
      start: z.int().nonnegative(),
      end: z.int().positive(),
      text: z.string().trim().min(1).max(4096),
    }),
  )
  .max(4096);
export function timedCues(part: SpeechPart, raw: unknown): Cue[] {
  const map = speedMap(part.length, part.speed);
  const limit = part.end - part.start;
  return response
    .parse(raw)
    .map(({ start, end, text }): Cue => {
      if (start >= end || start >= limit || end > limit + 100)
        throw new RangeError();
      const from = map.toOutput(part.sourceOffset + start);
      const to = map.toOutput(part.sourceOffset + Math.min(end, limit));
      return [part.offset + from, part.offset + Math.max(from + 1, to), text];
    })
    .sort((a, b) => a[0] - b[0]);
}
export function phrases(cues: Cue[]) {
  const rows: Cue[] = [];
  for (const [start, end, text] of cues) {
    const prev = rows.at(-1);
    if (
      prev &&
      start - prev[1] < 700 &&
      end - prev[0] <= 5500 &&
      prev[2].length + text.length < 95 &&
      !/[.!?]$/.test(prev[2])
    ) {
      prev[1] = Math.max(prev[1], end);
      prev[2] += " " + text;
    } else rows.push([start, end, text]);
  }
  return rows;
}
export function speechDestination(choice: ModelChoice) {
  if (!choice.audioChat) return destination(choice.provider, choice.route);
  return choice.provider === "openrouter"
    ? "https://openrouter.ai/api/v1/responses"
    : momentDestination(choice);
}
export function nimAudio(choice: ModelChoice, model: Model) {
  return (
    !!choice.audioChat &&
    !choice.protocol &&
    (choice.provider === nvidiaId ||
      (choice.provider === openCodeId &&
        choice.route?.startsWith("custom/") &&
        /nvidia|(^|-)nim($|-)/i.test(model.source ?? "")))
  );
}
export function destination(provider: string, route?: string) {
  if (route) {
    const base = workspaceBase(provider, route);
    if (!base) throw new RangeError();
    return base + "/audio/transcriptions";
  }
  switch (provider) {
    case "groq":
      return "https://api.groq.com/openai/v1/audio/transcriptions";
    case "openai":
      return "https://api.openai.com/v1/audio/transcriptions";
    case "gemini":
      return "https://generativelanguage.googleapis.com/v1beta/interactions";
    case "openrouter":
      return "https://openrouter.ai/api/v1/audio/transcriptions";
    default:
      if (provider.startsWith("custom:https://"))
        return provider.slice(7) + "/audio/transcriptions";
      throw new RangeError();
  }
}
