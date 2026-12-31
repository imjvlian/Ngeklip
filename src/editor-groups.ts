export const groups = ["Klip", "Visual", "Teks", "Audio", "AI"] as const;
export type Group = (typeof groups)[number];
const sections = {
  Klip: ["Potong", "Susun", "Kecepatan", "Kamera"],
  Visual: ["Bingkai", "Warna", "Efek", "Gambar"],
  Teks: ["Tulis", "Gaya", "Lapisan", "Transkrip", "Subtitle", "Animasi"],
  Audio: ["Tambah", "Mixer", "Waktu", "Beat"],
  AI: ["AI"],
} as const;
const pipTools = ["Susun", "Masker", "Latar"] as const;
export type Section =
  (typeof sections)[Group][number] | (typeof pipTools)[number];
export type EditorContext = {
  pip: boolean;
  clip?: boolean;
  track: boolean;
  text: boolean;
};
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
  if (group === "Teks")
    return [
      context.text ? "Tulis" : "Lapisan",
      "Transkrip",
      "Subtitle",
      "Animasi",
    ];
  return sections[group];
}
export function availableTool(section: Section, ctx: EditorContext): Section {
  const group = groupOf(section);
  if (ctx.text && (section === "Lapisan" || section === "Gaya")) return section;
  if (toolsFor(group, ctx).includes(section)) return section;
  return group === "Klip" ? "Susun" : group === "Audio" ? "Mixer" : "Lapisan";
}
export function panelFor(section: Section) {
  const group = groupOf(section);
  if (
    section === "Animasi" ||
    section === "Transkrip" ||
    section === "Subtitle"
  )
    return section;
  if (group === "Klip" && section !== "Potong") return "Bingkai";
  if (group === "Teks" || group === "Audio") return group;
  return section;
}

export const manualTools = ["Tulis", "Gaya", "Lapisan"] as const;

export function tabFor(section: Section, ctx: EditorContext): Section {
  return panelFor(section) === "Teks"
    ? ctx.text
      ? "Tulis"
      : "Lapisan"
    : section;
}

export function openGroup(
  group: Group,
  current: Section,
  ctx: EditorContext,
): Section {
  if (groupOf(current) === group) return availableTool(current, ctx);
  if (group === "Klip" && (ctx.pip || ctx.clip)) return "Susun";
  if (group === "Audio" && ctx.track) return "Mixer";
  return toolsFor(group, ctx)[0];
}
