import { brand } from "./ui";

type Sources = Record<"gallery" | "link" | "youtube" | "ai", () => void>;

export function sourceActions({ gallery, link, youtube, ai }: Sources) {
  return [
    [
      "Galeri",
      "images-outline",
      gallery,
      "Edit salinan video dari perangkat",
      "#7043CA",
      "#BEA1FF",
    ],
    [
      "Tautan",
      "link-outline",
      link,
      "Buka URL HTTPS langsung ke file MP4",
      "#AC431F",
      brand.peach,
    ],
    [
      "YouTube",
      "logo-youtube",
      youtube,
      "Tempel URL video atau rekaman siaran YouTube",
      "#BD213A",
      "#FF8B91",
    ],
    [
      "Klip AI",
      "sparkles",
      ai,
      "Cari momen dengan AI dari video galeri",
      "#AD1765",
      brand.pink,
    ],
  ] as const;
}
