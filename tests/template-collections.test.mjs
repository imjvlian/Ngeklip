import { test } from "node:test";
import assert from "node:assert/strict";
import { community } from "../src/community.ts";
import { presets, filterPresets } from "../src/presets.ts";
import { templateCollections } from "../src/template-collections.ts";

test("catalog contains built-ins and downloaded items, favorites include personal and community cards", () => {
  const mine = { ...presets[0], id: "mine-2", title: "Gaya podcast ibu" };
  const [downloaded, favorite] = community;
  const result = templateCollections(
    [downloaded.id, downloaded.id, "missing"],
    [favorite.id, mine.id, mine.id, "mine-9", presets[0].id],
    [mine],
  );
  assert.deepEqual(result.catalog, [...presets, downloaded]);
  assert.deepEqual(result.downloads, [downloaded]);
  assert.deepEqual(result.favorites, [presets[0], favorite, mine]);
  assert.deepEqual(
    filterPresets(" PODCAST IBU ", [], false, result.favorites),
    [mine],
  );
  assert.deepEqual(
    filterPresets(" PODCAST IBU ", [], false, result.catalog),
    [],
  );
});

test("removing a favorite or download updates counts without modifying the selected collection", () => {
  const first = templateCollections([community[0].id], [community[0].id], []);
  const removed = templateCollections([], [], []);
  assert.deepEqual(removed.downloads, []);
  assert.deepEqual(removed.favorites, []);
  assert.deepEqual(removed.catalog, presets);
  assert.deepEqual(first.favorites, [community[0]]);
  assert.deepEqual(first.downloads, [community[0]]);
});
