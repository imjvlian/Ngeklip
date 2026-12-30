import { durationSql } from "./database/projects.ts";

export const levels = [
  { minimum: 0, title: "Pemula" },
  { minimum: 3, title: "Perintis" },
  { minimum: 10, title: "Kreator" },
  { minimum: 25, title: "Editor" },
  { minimum: 50, title: "Maestro" },
] as const;

export function creatorLevel(count: number) {
  const index = levels.reduce(
    (current, level, i) => (count >= level.minimum ? i : current),
    0,
  );
  const level = levels[index];
  const next = levels[index + 1] ?? null;
  return {
    number: index + 1,
    title: level.title,
    next,
    remaining: next ? next.minimum - count : 0,
    progress: next
      ? (count - level.minimum) / (next.minimum - level.minimum)
      : 1,
  };
}

export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  const selected =
    words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return (
    selected
      .map((word) => Array.from(word)[0])
      .join("")
      .toUpperCase() || "N"
  );
}

export const statsQuery = `SELECT count(*) AS total,
  coalesce(sum(${durationSql}),0) AS duration,
  max(updated_at) AS lastEdited FROM projects`;
export type ProfileStats = {
  total: number;
  duration: number;
  lastEdited: number | null;
};

export function durationLabel(ms: number) {
  const seconds = Math.floor(ms / 1000);
  if (ms > 0 && seconds === 0) return "< 1 dtk";
  const parts = [
    Math.floor(seconds / 3600) + " jam",
    (Math.floor(seconds / 60) % 60) + " mnt",
    (seconds % 60) + " dtk",
  ];
  return parts.filter((part) => !part.startsWith("0 ")).join(" ") || "0 dtk";
}
