import type { Cue } from "./transcript.ts";
import type { ProjectDocument } from "./clip.ts";
import { textLayers } from "./presets.ts";
import { captionRange } from "./tracks.ts";
import type { Subtitles } from "./subtitles.ts";

export const maxCps = 20;
export const maxLine = 32;
export type Issue = "Cepat" | "Panjang" | "Bertumpuk" | "Dekat teks manual";
const yFor = (layer: Subtitles["style"]) =>
  layer.y ??
  (layer.position === "Bawah" ? 0.85 : layer.position === "Atas" ? 0.15 : 0.5);
export function manualConflicts(doc: ProjectDocument, track: Subtitles) {
  return textLayers(doc)
    .filter(
      (l) => l.caption.trim() && Math.abs(yFor(l) - yFor(track.style)) < 0.1,
    )
    .map((l) => captionRange(doc, l))
    .filter((r) => r.end > r.start)
    .sort((a, b) => a.start - b.start);
}
// Cues are sorted by start. Inspect only visible text, without altering timing.
export function checkReading(
  cues: Cue[],
  manual: { start: number; end: number }[] = [],
) {
  const issues = new Map<number, Issue[]>();
  let latest = -1,
    until = -1,
    manualIndex = 0;
  function flag(i: number, reason: Issue) {
    const list = issues.get(i);
    if (!list) issues.set(i, [reason]);
    else if (!list.includes(reason)) list.push(reason);
  }
  cues.forEach(([start, end, text], i) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const lines = trimmed.split(/\r?\n/);
    const lengths = lines.map((line) => Array.from(line.trim()).length);
    if (lengths.reduce((sum, x) => sum + x, 0) * 1000 > maxCps * (end - start))
      flag(i, "Cepat");
    if (lines.length > 2 || lengths.some((n) => n > maxLine))
      flag(i, "Panjang");
    if (start < until) {
      flag(latest, "Bertumpuk");
      flag(i, "Bertumpuk");
    }
    if (end > until) {
      latest = i;
      until = end;
    }
    while (manualIndex < manual.length && manual[manualIndex].end <= start)
      manualIndex++;
    if (manual[manualIndex]?.start < end) flag(i, "Dekat teks manual");
  });
  return { issues, indices: Array.from(issues.keys()).sort((a, b) => a - b) };
}
