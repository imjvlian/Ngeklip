import type { ProjectDocument } from "./clip";
import type { Cue } from "./transcript";
import { subtitleIndex, type Subtitles } from "./subtitles.ts";
import {
  animationPlan,
  initialAnimation,
  type Animation,
} from "./subtitle-animation.ts";

type Look = {
  name: string;
  motion: Pick<Animation, "effect"> & Partial<Animation>;
  style: Pick<Subtitles["style"], "size"> &
    Partial<
      Pick<
        Subtitles["style"],
        "background" | "stroke" | "font" | "color" | "shadow"
      >
    >;
};

export const looks: Look[] = [
  {
    name: "Kata emas",
    motion: { effect: "highlight", accent: "#FFD057" },
    style: { size: 20, stroke: true },
  },
  {
    name: "Pop tebal",
    motion: { effect: "pop" },
    style: { size: 24, background: true },
  },
  {
    name: "Neon ungu",
    motion: { effect: "glow", accent: "#CD9BFF" },
    style: { size: 16 },
  },
  {
    name: "Karaoke",
    motion: { effect: "karaoke", accent: "#FF76B5" },
    style: { size: 20, background: true },
  },
  {
    name: "Mesin tik",
    motion: { effect: "type", duration: 1000, easing: "linear" },
    style: { size: 16, font: "monospace", background: true, color: "#FFB18F" },
  },
  {
    name: "Sinema",
    motion: { effect: "fade", duration: 700, easing: "smooth" },
    style: { size: 16, font: "serif", shadow: true },
  },
  {
    name: "Pantul",
    motion: { effect: "bounce", intensity: 1, duration: 700 },
    style: { size: 24, color: "#FF76B5", stroke: true },
  },
  {
    name: "Terbit",
    motion: { effect: "up", duration: 400 },
    style: { size: 20, color: "#FFD057", stroke: true },
  },
];

export function withLook(track: Subtitles, look: Look): Subtitles {
  return {
    ...track,
    style: {
      ...track.style,
      color: "#FFFFFF",
      font: "sans-serif",
      stroke: false,
      shadow: false,
      background: false,
      ...look.style,
    },
    animation: { ...initialAnimation, ...look.motion },
  };
}

export function appliedLook(track: Subtitles) {
  if (!track.animation) return;
  const { animation, style } = track;
  return looks.find((look) => {
    if (look.motion.effect !== animation.effect) return false;
    const next = withLook(track, look);
    return (
      Object.entries(next.animation!).every(
        ([key, value]) => animation[key as keyof Animation] === value,
      ) &&
      Object.entries(next.style).every(
        ([key, value]) => style[key as keyof typeof style] === value,
      )
    );
  });
}

export function previewCue(rows: Cue[], ms: number) {
  const index = subtitleIndex(rows, ms);
  if (index !== -1 && rows[index][2].trim()) return rows[index];
  return (
    rows.find((cue) => cue[0] >= ms && cue[2].trim()) ??
    rows.find((cue) => cue[2].trim())
  );
}

// Prepare only the selected cue, retaining the original clock for word timing.
export function previewPlan(doc: ProjectDocument, track: Subtitles, cue: Cue) {
  return animationPlan({ ...doc, subtitles: { ...track, cues: [cue] } });
}
