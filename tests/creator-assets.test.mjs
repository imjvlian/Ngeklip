import { test } from "node:test";
import assert from "node:assert/strict";
import {
  frameIndex,
  effects,
  findAssets,
  makeSound,
  shelfSchema,
  stickers,
  emoji,
} from "../src/creator-assets.ts";
import { defaults } from "../src/audio.ts";
import { demo, initialStyle, projectSchema } from "../src/clip.ts";
import { editorHistory, initialHistory } from "../src/history.ts";
const base = {
  ...initialStyle,
  uri: demo,
  duration: 10000,
  start: 0,
  end: 10000,
};
const sprite = { count: 10, cols: 4, duration: 1000 };
const graphic = { uri: "image:badge.png", aspect: 1.25, sprite };
const track = {
  ...defaults,
  origin: "Myinstants",
  uri: "audio:sfx.ogg",
  name: "Reaksi",
  start: 1000,
  duration: 3000,
  peaks: [],
};
test("GIF cells follow output clock at exact boundaries, looping and after seeking", () => {
  assert.deepEqual(
    [-1, 0, 99, 100, 555, 999, 1000, 2050, 250].map((t) =>
      frameIndex(sprite, t),
    ),
    [0, 0, 0, 1, 5, 9, 0, 0, 2],
  );
  assert.equal(stickers.length, 12);
  assert.equal(emoji.length, 20);
});
test("Creator files retain GIF timing and audio source during save, undo and redo", () => {
  const patch = {
    audio: { source: defaults, track },
    images: [
      {
        ...graphic,
        x: 0.5,
        y: 0.5,
        width: 0.5,
        rotation: 0,
        start: 300,
        end: 5300,
      },
    ],
  };
  const state = editorHistory(initialHistory(base), { type: "edit", patch });
  const undo = editorHistory(state, { type: "undo" });
  assert.deepEqual(undo.doc, base);
  const restored = projectSchema.parse(
    JSON.parse(JSON.stringify(editorHistory(undo, { type: "redo" }).doc)),
  );
  assert.deepEqual(restored.images[0].sprite, sprite);
  assert.equal(restored.audio.track.origin, "Myinstants");
});
test("Personal shelf validates local references, sources and atlas limits", () => {
  const files = [
    { type: "picture", name: "GIF", file: graphic },
    { type: "myinstants", file: track },
  ];
  assert.deepEqual(shelfSchema.parse(JSON.parse(JSON.stringify({ files }))), {
    files,
    stars: [],
  });
  assert.deepEqual(shelfSchema.parse({}), { files: [], stars: [] });
  for (const change of [
    { uri: "image:../badge.png" },
    { sprite: { ...sprite, count: 49 } },
    { sprite: { ...sprite, cols: 1 } },
    { sprite: { ...sprite, duration: 0 } },
    { sprite: { ...sprite, duration: 6001 } },
  ]) {
    assert.equal(
      shelfSchema.safeParse({
        files: [{ ...files[0], file: { ...graphic, ...change } }],
      }).success,
      false,
    );
  }
  assert.equal(
    shelfSchema.safeParse({ files: Array(65).fill(files[0]) }).success,
    false,
  );
});
test("Favorites and case-insensitive search only see the current sound collection", () => {
  const rows = effects.map((e, i) => ({ ...e, id: "fx-" + i }));
  assert.deepEqual(findAssets(rows, "  PaN ", [], false), []);
  assert.deepEqual(findAssets(rows, " KLI ", [], false), [rows[0]]);
  assert.deepEqual(findAssets(rows, "", ["fx-2", "audio:sfx.ogg"], true), [
    rows[2],
  ]);
});
test("All local one-shots are distinct, deterministic mono PCM with exact lengths and silent endpoints", () => {
  const outputs = new Set();
  effects.forEach(({ ms }, i) => {
    const wav = makeSound(i);
    assert.deepEqual(wav, makeSound(i));
    const view = new DataView(wav.buffer);
    assert.equal(Buffer.from(wav.slice(0, 4)).toString(), "RIFF");
    assert.equal(view.getUint32(4, true), wav.length - 8);
    assert.equal(view.getUint16(20, true), 1);
    assert.equal(view.getUint16(22, true), 1);
    assert.equal(view.getUint32(24, true), 24000);
    assert.equal(view.getUint16(34, true), 16);
    assert.equal(view.getUint32(40, true), ms * 48);
    assert.equal(wav.length, ms * 48 + 44);
    assert.equal(view.getInt16(44, true), 0);
    assert.equal(view.getInt16(wav.length - 2, true), 0);
    assert.ok(wav.slice(44).some((n) => n > 0));
    outputs.add(Buffer.from(wav.slice(44, 104)).toString("hex"));
  });
  assert.equal(outputs.size, 8);
});
