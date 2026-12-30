import type { Moment } from "./moments";
export type Order = "score" | "time" | "duration" | "selected";
export function orderedMoments(
  items: Moment[],
  selected: number[],
  order: Order,
  query: string,
) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  const matches = items
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => {
      const text = (m.hook + " " + m.reason).toLowerCase();
      return terms.every((term) => text.includes(term));
    });
  return matches.sort((a, b) => {
    const byScore = b.m.score - a.m.score || a.m.start - b.m.start;
    switch (order) {
      case "time":
        return a.m.start - b.m.start || byScore;
      case "duration":
        return b.m.end - b.m.start - (a.m.end - a.m.start) || byScore;
      case "selected":
        return (
          Number(selected.includes(b.i)) - Number(selected.includes(a.i)) ||
          byScore
        );
      default:
        return byScore;
    }
  });
}
