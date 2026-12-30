import { speechPlan, type Cue, type Transcript } from "./transcript.ts";
import type { ProjectDocument } from "./clip";
export type Subtitles = NonNullable<ProjectDocument["subtitles"]>;

function splitText(text: string) {
  const chunks: string[] = [];
  for (const word of text.trim().split(/\s+/u)) {
    const last = chunks.at(-1);
    if (last && last.length + word.length < 28)
      chunks[chunks.length - 1] += " " + word;
    else {
      let part = "";
      for (const char of word) {
        if (part.length + char.length > 28) {
          chunks.push(part);
          part = "";
        }
        part += char;
      }
      chunks.push(part);
    }
  }
  return chunks;
}
export function buildSubtitles({
  timeline,
  duration,
  cues,
}: Transcript): Subtitles {
  const rows: Cue[] = [];
  for (const [start, end, text] of cues) {
    const chunks = splitText(text);
    const total = chunks.reduce((sum, s) => sum + s.length, 0);
    let cursor = start,
      used = 0;
    for (const chunk of chunks) {
      used += chunk.length;
      const until = start + Math.round(((end - start) * used) / total);
      const last = rows.at(-1);
      if (
        last &&
        cursor - last[1] < 600 &&
        until - last[0] <= 3500 &&
        last[2].length + chunk.length < 28 &&
        !/[.!?…]$/.test(last[2])
      ) {
        last[1] = Math.max(last[1], until);
        last[2] += /^[,.!?]/.test(chunk) ? chunk : " " + chunk;
      } else {
        if (last && last[1] > cursor) last[1] = cursor;
        if (
          (last && last[0] >= last[1]) ||
          until <= cursor ||
          rows.length >= 40000
        )
          throw new RangeError();
        rows.push([cursor, until, chunk]);
      }
      cursor = until;
    }
  }
  return {
    timeline,
    duration,
    cues: rows,
    style: {
      color: "#FFFFFF",
      position: "Bawah",
      size: 16,
      stroke: true,
      background: false,
    },
  };
}
export function currentSubtitles(doc: ProjectDocument) {
  if (!doc.subtitles) return;
  try {
    const plan = speechPlan(doc);
    if (
      doc.subtitles.timeline === plan.timeline &&
      doc.subtitles.duration === plan.duration
    )
      return doc.subtitles;
  } catch {
    return;
  }
}
export function subtitleIndex(rows: Cue[], ms: number) {
  let lo = 0,
    hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (rows[mid][1] <= ms) lo = mid + 1;
    else hi = mid;
  }
  const row = rows[lo];
  return row && row[0] <= ms ? lo : -1;
}
export function subtitleAt(rows: Cue[], ms: number) {
  return rows[subtitleIndex(rows, ms)];
}
export function adjustCue(
  track: Subtitles,
  index: number,
  edge: 0 | 1,
  delta: number,
): Cue {
  const [start, end, text] = track.cues[index];
  const min = track.cues[index - 1]?.[1] ?? 0,
    max = track.cues[index + 1]?.[0] ?? track.duration;
  return edge === 0
    ? [Math.max(min, Math.min(start + delta, end - 1)), end, text]
    : [start, Math.min(max, Math.max(end + delta, start + 1)), text];
}
