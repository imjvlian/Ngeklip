import { labels, isSuccess } from "../../../src/usage.ts";
import { aws } from "../content/storage.mjs";

export function summary(items, days, now = Date.now()) {
  if (![1, 7, 30].includes(days)) throw Error("Range");
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(now + 7 * 3600000 - i * 86400000).toISOString().slice(0, 10),
  );
  const totals = Object.keys(labels).map((key) => ({
    key,
    label: labels[key],
    success: isSuccess(key),
    count: 0,
  }));
  const series = dates.reverse().map((day) => {
    const item = items.find((i) => i.day?.S === day);
    let success = 0,
      errors = 0;
    for (const metric of totals) {
      const count = Number(item?.[metric.key]?.N ?? 0);
      if (!Number.isSafeInteger(count) || count < 0) throw Error("Counter");
      metric.count += count;
      if (metric.success) success += count;
      else errors += count;
    }
    return { day, success, errors };
  });
  return {
    series,
    totals: totals.filter((t) => t.count > 0).sort((a, b) => b.count - a.count),
  };
}
export async function metrics(days) {
  const { Stacks } = await aws(
    "cloudformation",
    "describe-stacks",
    "--stack-name",
    "ngeklip-metrics-beta",
  );
  const table = Stacks[0].Outputs.find(
    (o) => o.OutputKey === "Table",
  )?.OutputValue;
  if (!/^ngeklip-metrics-beta-Daily-[a-zA-Z0-9]+$/.test(table))
    throw Error("Table");
  const { Items } = await aws(
    "dynamodb",
    "scan",
    "--table-name",
    table,
    "--consistent-read",
  );
  return summary(Items, days);
}
