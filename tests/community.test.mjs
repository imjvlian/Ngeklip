import assert from "node:assert/strict";
import { test } from "node:test";
import {
  community,
  creatorCollection,
  creators,
  explore,
  readActivity,
  updateActivity,
} from "../src/community.ts";
import { filterPresets, presets } from "../src/presets.ts";
import { demo, initialStyle, projectSchema } from "../src/clip.ts";

test("demo community items have unique IDs, valid creators and editable styles", () => {
  const catalog = [...presets, ...community];
  assert.equal(new Set(catalog.map((item) => item.id)).size, catalog.length);
  for (const item of community) {
    assert.ok(creators.some((c) => c.id === item.creator));
    projectSchema.parse({
      ...initialStyle,
      ...item.style,
      uri: demo,
      start: 0,
      end: 3000,
      duration: 10000,
    });
    assert.deepEqual(filterPresets("", [item.id], true, catalog), [item]);
  }
});
test("community supports title, category, creator, popularity, recency and liked filters", () => {
  assert.equal(explore("lampu", "Populer", [])[0].id, "kota");
  assert.equal(explore(" GAMING ", "Populer", [])[0].id, "arena");
  assert.equal(explore("Nara Pagi", "Terbaru", [])[0].id, "pagi");
  assert.equal(explore("", "Terbaru", [])[0].id, "bincang");
  assert.deepEqual(
    explore("", "Disukai", ["kota", "arena"]).map((p) => p.id),
    ["kota", "arena"],
  );
  assert.deepEqual(explore("", "Disukai", []), []);
});
test("local interactions round trip independently, reports deduplicate and cleanup only removes downloads", () => {
  let state = readActivity(null);
  state = updateActivity(state, { kind: "liked", id: "kota" });
  state = updateActivity(state, { kind: "downloads", id: "kota" });
  state = updateActivity(state, {
    kind: "report",
    id: "arena",
    reason: "Spam",
  });
  state = updateActivity(state, {
    kind: "report",
    id: "arena",
    reason: "Hak cipta",
  });
  assert.deepEqual(readActivity(JSON.stringify(state)), state);
  const cleared = updateActivity(state, { kind: "clearDownloads" });
  assert.deepEqual(cleared, {
    liked: ["kota"],
    downloads: [],
    reports: [{ id: "arena", reason: "Hak cipta" }],
  });
  assert.deepEqual(state.downloads, ["kota"]);
  assert.deepEqual(
    updateActivity(cleared, { kind: "liked", id: "kota" }).liked,
    [],
  );
  assert.throws(() =>
    updateActivity(state, { kind: "downloads", id: "unknown" }),
  );
  assert.deepEqual(readActivity("broken"), readActivity(null));
});

test("creator collections isolate demo likes, handles and unknown creators", () => {
  for (const creator of creators) {
    const { items, likes } = creatorCollection(creator.id, []);
    assert.ok(items.length);
    const handles = explore(
      " @" + creator.id.toUpperCase() + " ",
      "Populer",
      [],
    );
    assert.deepEqual(
      handles.map((t) => t.id).sort(),
      items.map((t) => t.id).sort(),
    );
    const other = community.find((t) => t.creator !== creator.id);
    assert.equal(
      creatorCollection(creator.id, [items[0].id, items[0].id, other.id]).likes,
      likes + 1,
    );
  }
  assert.deepEqual(creatorCollection("unknown", []), { items: [], likes: 0 });
});
