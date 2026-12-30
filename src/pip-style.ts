import { z } from "zod";

export const masks = ["none", "circle", "square", "oval"] as const;
export const blends = [
  "normal",
  "multiply",
  "screen",
  "overlay",
  "difference",
] as const;
const keyColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const cutout = z.object({
  mode: z.enum(["chroma", "person"]),
  color: keyColor,
  tolerance: z.number().min(0).max(1),
  softness: z.number().min(0).max(1),
});
export type Cutout = z.infer<typeof cutout>;
export const defaultCutout: Cutout = {
  mode: "chroma",
  color: "#00FF00",
  tolerance: 0.3,
  softness: 0.1,
};

export function parseKeyColor(text: string) {
  const color = "#" + text.trim().replace(/^#/, "").toUpperCase();
  return keyColor.safeParse(color).success ? color : undefined;
}

export const pipFields = {
  cutout: cutout.optional(),
  mask: z.enum(masks).optional(),
  maskSize: z.number().min(0.2).max(1).optional(),
  blend: z.enum(blends).optional(),
};
export type PipStyle = z.infer<z.ZodObject<typeof pipFields>>;

export function hasPipEffect(p: PipStyle) {
  return (p.mask ?? "none") !== "none" || (p.blend ?? "normal") !== "normal";
}

// Preserve the source framing while clipping the center of the portrait canvas.
export function maskBox({ mask = "none", maskSize = 1 }: PipStyle) {
  const width = mask === "none" ? 1 : maskSize;
  const height =
    mask === "circle" || mask === "square" ? (width * 9) / 16 : width;
  return { width, height, round: mask === "circle" || mask === "oval" };
}
