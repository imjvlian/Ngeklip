import { joinSchema } from "./joins.ts";
import { effectsSchema } from "./effects.ts";
import { layerMotionSchema } from "./layer-motion.ts";
import { animationSchema } from "./subtitle-animation.ts";
import { vodReference } from "./vod.ts";
import { transcriptSchema } from "./transcript.ts";
import { cameraSchema } from "./camera.ts";
import { pipFields } from "./pip-style.ts";
import { gradeSchema } from "./color-grade.ts";
import { audioSchema } from "./audio.ts";
import { z } from "zod";

export const source = z
  .string()
  .trim()
  .url()
  .refine((value) => {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return false;
    }
    return url.protocol === "https:" && !url.username && !url.password;
  });

export const demo = "demo:senja";
// Persist only the app-owned file name. Never resolve a picker path from project JSON.
export const localSource = z
  .string()
  .regex(/^local:[a-zA-Z0-9_-]{1,128}\.mp4$/);
export const initialStyle = {
  caption: "",
  fit: "cover",
  position: "Bawah",
  color: "#FFFFFF",
  size: 20,
} as const;

const edge = z.number().min(0).max(1);
const frameCrop = z
  .object({ left: edge, top: edge, right: edge, bottom: edge })
  .refine((c) => c.right - c.left >= 0.049999 && c.bottom - c.top >= 0.049999)
  .optional();
export type FrameCrop = NonNullable<z.infer<typeof frameCrop>>;
const captionFields = {
  frameCrop,
  x: z.number().min(0).max(1).optional(),
  y: z.number().min(0).max(1).optional(),
  rotation: z.number().min(-180).max(180).optional(),
  scale: z.number().min(0.4).max(3).optional(),
  font: z.enum(["sans-serif", "serif", "monospace"]).optional(),
  stroke: z.boolean().optional(),
  shadow: z.boolean().optional(),
  background: z.boolean().optional(),
  position: z.enum(["Atas", "Tengah", "Bawah"]),
  color: z.enum([
    "#FFFFFF",
    "#CD9BFF",
    "#FF76B5",
    "#FFB18F",
    "#D1FF60",
    "#FFD057",
  ]),
  size: z.union([z.literal(16), z.literal(20), z.literal(24)]),
};

export const subtitleStyleSchema = z.object(captionFields);
export const subtitleDefaultsSchema = z.strictObject({
  style: subtitleStyleSchema,
  animation: animationSchema.optional(),
});
export const templateSchema = z.strictObject({
  version: z.literal(1),
  title: z.string().trim().min(1).max(60),
  style: z.strictObject({
    caption: z.string().trim().min(1).max(80),
    ...captionFields,
  }),
});

const layerSchema = z.object({
  layerMotion: layerMotionSchema.optional(),
  timing: z.literal("output").optional(),
  ...captionFields,
  caption: z.string().max(80),
  id: z.string().min(1).max(64),
  start: z.int().nonnegative(),
  end: z.int().positive(),
});
export type TextLayer = z.infer<typeof layerSchema>;

export const imageKey = z.string().regex(/^image:[a-zA-Z0-9_-]{1,96}\.png$/);
export const spriteSchema = z
  .object({
    count: z.int().min(2).max(48),
    cols: z.int().min(2).max(7),
    duration: z.int().min(1).max(6000),
  })
  .refine((s) => s.cols === Math.ceil(Math.sqrt(s.count)));
const picture = z
  .object({
    uri: imageKey,
    sprite: spriteSchema.optional(),
    layerMotion: layerMotionSchema.optional(),
    frameCrop,
    start: z.int().nonnegative(),
    end: z.int().positive(),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    width: z.number().min(0.05).max(1),
    rotation: z.number().min(-180).max(180),
    aspect: z.number().positive(),
  })
  .refine((p) => p.start < p.end);
export type Picture = z.infer<typeof picture>;

const videoUri = z.union([z.literal(demo), localSource, source]);
const rate = z.number().min(0.5).max(2);
const pose = z.object({
  opacity: z.number().min(0).max(1).optional(),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  rotation: z.number().min(-180).max(180),
  scale: z.number().min(0.1).max(4),
});
export const transform = pose.extend({
  frameCrop,
  crop: z.number().min(0).max(0.4),
  end: pose.optional(),
  points: z
    .array(pose.extend({ at: z.int().min(1).max(99) }))
    .max(99)
    .refine((rows) => rows.every((p, i) => !i || p.at > rows[i - 1].at))
    .optional(),
});
const motion = {
  layerMotion: layerMotionSchema.optional(),
  camera: cameraSchema.optional(),
  grade: gradeSchema.optional(),
  speed: z
    .union([
      rate,
      z.tuple([rate, rate, rate]),
      z.object({
        steps: z
          .array(z.tuple([z.int().nonnegative(), rate]))
          .min(1)
          .max(16)
          .refine((rows) =>
            rows.every(([start], i) =>
              i ? start > rows[i - 1][0] : start === 0,
            ),
          ),
      }),
    ])
    .optional(),
  transform: transform.optional(),
  transition: z.enum(["fade", "none"]).optional(),
};
const part = {
  uri: videoUri,
  start: z.int().nonnegative(),
  end: z.int().positive(),
};
export const projectSchema = z
  .object({
    subtitleDefaults: subtitleDefaultsSchema.optional(),
    uri: videoUri,
    images: z.array(picture).max(6).optional(),
    effects: effectsSchema.optional(),
    audio: audioSchema.optional(),
    vod: vodReference.optional(),
    aiOrigin: z
      .object({
        provider: z.string().max(270),
        model: z.string().max(192),
        start: z.int().nonnegative(),
        end: z.int().positive(),
        hook: z.string().max(240),
        reason: z.string().max(240),
        score: z.int().min(0).max(100),
      })
      .refine((m) => m.end > m.start)
      .optional(),
    transcript: transcriptSchema.optional(),
    subtitles: z
      .object({
        timeline: z.string().min(1).max(16000),
        duration: z.int().positive(),
        style: subtitleStyleSchema,
        animation: animationSchema.optional(),
        cues: z
          .array(
            z.tuple([
              z.int().nonnegative(),
              z.int().positive(),
              z.string().max(80),
            ]),
          )
          .min(1)
          .max(40000),
      })
      .refine((t) =>
        t.cues.every(
          ([start, end], i) =>
            start < end &&
            end <= t.duration &&
            (!i || start >= t.cues[i - 1][1]),
        ),
      )
      .optional(),
    ...motion,
    clips: z
      .array(
        z
          .object({
            ...part,
            ...motion,
            entry: joinSchema.optional(),
            fit: z.enum(["contain", "cover"]),
            duration: z.int().positive(),
          })
          .refine((c) => c.start < c.end && c.end <= c.duration),
      )
      .max(12)
      .optional(),
    pip: z
      .array(
        z
          .object({
            ...part,
            ...pipFields,
            facecam: frameCrop,
            discord: z.literal(true).optional(),
            layerMotion: layerMotionSchema.optional(),
            grade: gradeSchema.optional(),
            offset: z.int().nonnegative(),
            transform,
            duration: z.int().positive().optional(),
          })
          .refine(
            (c) =>
              c.start < c.end &&
              (c.duration === undefined || c.end <= c.duration),
          ),
      )
      .max(2)
      .optional(),
    version: z.literal(1).optional(),
    segments: z
      .array(
        z.object({
          start: z.int().nonnegative(),
          end: z.int().positive(),
          entry: joinSchema.optional(),
        }),
      )
      .min(1)
      .max(64)
      .optional(),
    layers: z.array(layerSchema).max(32).optional(),
    fileName: z.string().max(255).optional(),
    start: z.int().nonnegative(),
    end: z.int().positive(),
    duration: z.int().positive(),
    caption: z.string().max(80),
    fit: z.enum(["contain", "cover"]),
    ...captionFields,
  })
  .refine((d) => d.start < d.end && d.end <= d.duration)
  .refine(
    (d) =>
      !d.segments ||
      d.segments.every(
        (s, i, all) =>
          s.start >= (i ? all[i - 1].end : d.start) &&
          s.end > s.start &&
          s.end <= d.end,
      ),
  )
  .refine(
    (d) =>
      !d.layers ||
      (d.layers.every(
        (l) =>
          l.start < l.end && (l.timing === "output" || l.end <= d.duration),
      ) &&
        new Set(d.layers.map((l) => l.id)).size === d.layers.length),
  );

export type ProjectDocument = z.infer<typeof projectSchema>;

export function clock(ms: number) {
  const total = Math.floor(ms / 1000);
  return (
    [Math.floor(total / 60), total % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":") +
    "." +
    String(Math.floor(ms % 1000)).padStart(3, "0")
  );
}
