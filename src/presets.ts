import type { ProjectDocument } from "./clip";

export type CaptionStyle = Pick<
  ProjectDocument,
  | "caption"
  | "position"
  | "size"
  | "color"
  | "x"
  | "y"
  | "rotation"
  | "scale"
  | "font"
  | "stroke"
  | "shadow"
  | "background"
>;

export const presets = [
  {
    id: "senja",
    title: "Catatan Senja",
    poster: ["#833965", "#ED7252"],
    style: {
      caption: "Senja hari ini",
      position: "Bawah",
      size: 20,
      color: "#FFB18F",
    },
  },
  {
    id: "sorotan",
    title: "Sorotan",
    poster: ["#392B91", "#0B0C22"],
    style: {
      caption: "MOMEN TERBAIK",
      position: "Tengah",
      size: 24,
      color: "#FFD057",
    },
  },
  {
    id: "cerita",
    title: "Cerita Singkat",
    poster: ["#8A184E", "#2B0F37"],
    style: {
      caption: "Satu cerita",
      position: "Atas",
      size: 16,
      color: "#FFFFFF",
    },
  },

  {
    id: "podcast",
    title: "Obrolan",
    poster: ["#196677", "#071E30"],
    style: {
      caption: "Kata mereka",
      position: "Bawah",
      size: 16,
      color: "#FFFFFF",
    },
  },
  {
    id: "intro",
    title: "Pembuka",
    poster: ["#862680", "#211445"],
    style: {
      caption: "EPISODE 01",
      position: "Atas",
      size: 24,
      color: "#FF76B5",
    },
  },
  {
    id: "quote",
    title: "Kutipan",
    poster: ["#393C7F", "#111426"],
    style: {
      caption: "Satu langkah lagi",
      position: "Tengah",
      size: 20,
      color: "#CD9BFF",
    },
  },
] as const satisfies readonly {
  id: string;
  title: string;
  poster: readonly [string, string];
  style: CaptionStyle;
}[];

export type Preset = {
  id: string;
  title: string;
  poster: readonly [string, string];
  style: CaptionStyle;
};

export function applyPreset(
  doc: ProjectDocument,
  preset: CaptionStyle,
): ProjectDocument {
  const base = { ...doc };
  for (const key of optionalKeys) delete base[key];
  return {
    ...base,
    ...captionOnly(preset),
    caption: doc.caption.trim() ? doc.caption : preset.caption,
  };
}

export function filterPresets(
  query: string,
  favorites: readonly string[],
  savedOnly: boolean,
  items: readonly Preset[] = presets,
) {
  const term = query.trim().toLowerCase();
  return items.filter(
    (p) =>
      (!savedOnly || favorites.includes(p.id)) &&
      [p.title, p.style.caption, p.style.position].some((str) =>
        str.toLowerCase().includes(term),
      ),
  );
}

const optionalKeys = [
  "x",
  "y",
  "rotation",
  "scale",
  "font",
  "stroke",
  "shadow",
  "background",
] as const;
export function captionOnly(style: CaptionStyle): CaptionStyle {
  const { caption, position, size, color } = style;
  const extras = Object.fromEntries(
    optionalKeys
      .filter((key) => style[key] !== undefined)
      .map((key) => [key, style[key]]),
  );
  return { caption, position, size, color, ...extras };
}
