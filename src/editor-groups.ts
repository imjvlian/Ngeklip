export const groups = ["Klip", "Visual", "Teks", "Audio", "AI"] as const;
export type Group = (typeof groups)[number];
const sections = {
  Klip: ["Potong", "Susun", "Kecepatan", "Kamera"],
  Visual: ["Bingkai", "Warna", "Gambar"],
  Teks: ["Tulis", "Gaya", "Lapisan", "Animasi"],
  Audio: ["Tambah", "Mixer", "Waktu", "Beat"],
  AI: ["AI"],
} as const;
const pipTools = ["Susun", "Masker", "Latar"] as const;
export type Section =
  (typeof sections)[Group][number] | (typeof pipTools)[number];
export type EditorContext = { pip: boolean; track: boolean; text: boolean };
export function groupOf(section: Section): Group {
  if (section === "Masker" || section === "Latar") return "Klip";
  return groups.find((g) =>
    (sections[g] as readonly Section[]).includes(section),
  )!;
}
export function toolsFor(
  group: Group,
  context: EditorContext,
): readonly Section[] {
  if (group === "Klip" && context.pip) return ["Potong", ...pipTools];
  if (group === "Audio" && !context.track) return ["Tambah", "Mixer"];
  if (group === "Teks" && !context.text) return ["Lapisan", "Animasi"];
  return sections[group];
}
export function availableTool(section: Section, ctx: EditorContext): Section {
  const group = groupOf(section);
  if (toolsFor(group, ctx).includes(section)) return section;
  return group === "Klip" ? "Susun" : group === "Audio" ? "Mixer" : "Lapisan";
}
export function panelFor(section: Section) {
  const group = groupOf(section);
  if (section === "Animasi") return section;
  if (group === "Klip" && section !== "Potong") return "Bingkai";
  if (group === "Teks" || group === "Audio") return group;
  return section;
}
