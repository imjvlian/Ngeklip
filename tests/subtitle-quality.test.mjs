import test from "node:test";
import assert from "node:assert/strict";
import { checkReading, manualConflicts } from "../src/subtitle-quality.ts";
import { initialStyle, demo } from "../src/clip.ts";

test("Reading hints count code points, ignore hidden lines and include both overlapping cues", () => {
  const cues = [
    [0, 1000, "😀".repeat(20)],
    [1000, 2000, "a".repeat(21)],
    [2000, 5000, "x".repeat(33)],
    [2800, 3200, "halo"],
    [3200, 4000, " "],
    [5000, 6000, "a\nb\nc"],
  ];
  const result = checkReading(cues);
  assert.deepEqual(result.indices, [1, 2, 3, 5]);
  assert.deepEqual(result.issues.get(1), ["Cepat"]);
  assert.deepEqual(result.issues.get(2), ["Panjang", "Bertumpuk"]);
  assert.deepEqual(result.issues.get(3), ["Bertumpuk"]);
  assert.deepEqual(result.issues.get(5), ["Panjang"]);
});
test("Manual text conflicts use edited time, vertical position and exclusive end", () => {
  const doc = {
    ...initialStyle,
    uri: demo,
    duration: 8000,
    start: 1000,
    end: 7000,
    speed: 2,
    layers: [
      { ...initialStyle, caption: "Judul", start: 3000, end: 5000 },
      {
        ...initialStyle,
        caption: "Atas",
        position: "Atas",
        start: 1000,
        end: 3000,
      },
    ],
  };
  const ranges = manualConflicts(doc, { style: initialStyle });
  assert.deepEqual(ranges, [{ start: 1000, end: 2000 }]);
  assert.deepEqual(
    checkReading(
      [
        [0, 1000, "A"],
        [1000, 2000, "B"],
        [2000, 3000, "C"],
      ],
      ranges,
    ).indices,
    [1],
  );
});
