import { test } from "node:test";
import assert from "node:assert/strict";
import {
  groups,
  groupOf,
  availableTool,
  toolsFor,
  panelFor,
} from "../src/editor-groups.ts";
const empty = { pip: false, text: false, track: false };
const full = { pip: true, text: true, track: true };
test("editor groups have at most four visible actions, with a reachable panel in every selection", () => {
  const seen = new Set();
  for (const pip of [true, false])
    for (const text of [true, false])
      for (const track of [true, false]) {
        const ctx = { pip, text, track };
        for (const group of groups) {
          const items = toolsFor(group, ctx);
          assert.ok(items.length > 0 && items.length <= 4);
          for (const item of items) {
            seen.add(item);
            assert.equal(groupOf(item), group);
            assert.equal(availableTool(item, ctx), item);
            assert.ok(
              [
                "Potong",
                "Bingkai",
                "Teks",
                "Animasi",
                "Warna",
                "Audio",
                "Gambar",
                "AI",
              ].includes(panelFor(item)),
            );
          }
        }
        for (const item of seen)
          assert.ok(
            toolsFor(groupOf(item), ctx).includes(availableTool(item, ctx)),
          );
      }
  assert.deepEqual(
    [...seen].sort(),
    [
      "Potong",
      "Susun",
      "Kecepatan",
      "Kamera",
      "Masker",
      "Latar",
      "Bingkai",
      "Warna",
      "Gambar",
      "Tulis",
      "Gaya",
      "Lapisan",
      "Animasi",
      "Tambah",
      "Mixer",
      "Waktu",
      "Beat",
      "AI",
    ].sort(),
  );
});
test("switching to PiP replaces camera and speed with mask and background", () => {
  assert.deepEqual(toolsFor("Klip", full), [
    "Potong",
    "Susun",
    "Masker",
    "Latar",
  ]);
  assert.equal(availableTool("Kamera", full), "Susun");
  assert.equal(availableTool("Latar", empty), "Susun");
});
test("deleted tracks or captions leave a working panel", () => {
  assert.equal(availableTool("Waktu", empty), "Mixer");
  assert.equal(availableTool("Beat", empty), "Mixer");
  assert.equal(availableTool("Gaya", empty), "Lapisan");
  assert.equal(availableTool("Tulis", empty), "Lapisan");
});
