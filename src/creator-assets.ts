import { z } from "zod";
import { imageKey, spriteSchema } from "./clip.ts";
import { trackSchema } from "./audio.ts";

export const pictureAsset = z.object({
  uri: imageKey,
  aspect: z.number().finite().positive(),
  sprite: spriteSchema.optional(),
});
export type PictureAsset = z.infer<typeof pictureAsset>;
export const savedAsset = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("picture"),
    name: z.string().max(100),
    file: pictureAsset,
  }),
  z.object({
    type: z.enum(["music", "sound", "myinstants"]),
    file: trackSchema,
  }),
]);
export type SavedAsset = z.infer<typeof savedAsset>;
export const shelfSchema = z.object({
  files: z.array(savedAsset).max(64).default([]),
  stars: z.array(z.string().max(110)).max(128).default([]),
});
export type Shelf = z.infer<typeof shelfSchema>;
export function frameIndex(
  sprite: NonNullable<PictureAsset["sprite"]>,
  elapsed: number,
) {
  return Math.floor(
    ((Math.max(elapsed, 0) % sprite.duration) * sprite.count) / sprite.duration,
  );
}
export function findAssets<T extends { name: string; id: string }>(
  items: T[],
  query: string,
  stars: string[],
  favorites: boolean,
) {
  const key = query.trim().toLocaleLowerCase("id");
  return items.filter(
    (item) =>
      (!favorites || stars.includes(item.id)) &&
      item.name.toLocaleLowerCase("id").includes(key),
  );
}
export const stickers = [
  "GG!",
  "WOW",
  "KO!",
  "MVP",
  "1 HP",
  "LOL",
  "EZ",
  "ACE",
  "BOOM",
  "OMG",
  "BRB",
  "OK!",
];
export const emoji = [
  "🔥",
  "😂",
  "🤣",
  "💀",
  "😱",
  "😍",
  "😭",
  "😎",
  "🤔",
  "🤯",
  "🤡",
  "👍",
  "👏",
  "🎉",
  "🏆",
  "🎮",
  "❤️",
  "⚡",
  "🚀",
  "👀",
];

export const effects = [
  { name: "Klik", ms: 110 },
  { name: "Pop", ms: 200 },
  { name: "Hantaman", ms: 440 },
  { name: "Desir", ms: 600 },
  { name: "Kamera", ms: 250 },
  { name: "Statis", ms: 360 },
  { name: "Gelembung", ms: 320 },
  { name: "Hembusan", ms: 920 },
];
// Procedural non-musical one-shots, generated only on selection.
export function makeSound(index: number) {
  const rate = 24000;
  const samples = effects[index].ms * 24;
  const bytes = new Uint8Array(44 + 2 * samples);
  const view = new DataView(bytes.buffer);
  function text(i: number, s: string) {
    for (const c of s) bytes[i++] = c.charCodeAt(0);
  }
  text(0, "RIFF");
  text(8, "WAVEfmt ");
  text(36, "data");
  for (const [i, n] of [
    [4, bytes.length - 8],
    [16, 16],
    [24, rate],
    [28, rate * 2],
    [40, samples * 2],
  ])
    view.setUint32(i, n, true);
  for (const [i, n] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    view.setUint16(i, n, true);
  let seed = 28412,
    low = 0;
  for (let i = 0; i < samples; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    low += 0.11 * (noise - low);
    const x = i / samples;
    const t = (i / rate) * 2 * Math.PI;
    let value = 0;
    switch (index) {
      case 0:
        value = (noise * 0.55 + Math.sin(t * 1640) * 0.45) * Math.exp(-x * 15);
        break;
      case 1:
        value = Math.sin(t * (770 - 350 * x)) * Math.exp(-x * 6);
        break;
      case 2:
        value =
          (0.72 * Math.sin(t * (120 - 50 * x)) + 0.28 * noise) *
          Math.exp(-x * 6);
        break;
      case 3:
        value = (noise * 0.25 + low) * Math.pow(Math.sin(x * Math.PI), 3);
        break;
      case 4:
        value =
          noise *
          (Math.exp(-x * 28) + (x > 0.44 ? Math.exp((0.44 - x) * 26) : 0));
        break;
      case 5:
        value = (noise - low) * 0.52;
        break;
      case 6:
        value = Math.sin(t * (185 + 450 * x)) * Math.sin(x * Math.PI) * 0.7;
        break;
      case 7:
        value = low * 1.6 * Math.sin(x * Math.PI);
        break;
    }
    view.setInt16(
      44 + i * 2,
      Math.min(1, i / 12, (samples - i - 1) / 180) *
        Math.max(-1, Math.min(value, 1)) *
        27000,
      true,
    );
  }
  return bytes;
}
