import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyEdit,
  captureEdit,
  captureProjectEdit,
  projectSlots,
  savedTemplateSchema,
} from "../src/edit-template.ts";
import { projectSchema, initialStyle, demo } from "../src/clip.ts";
import { initialHistory, editorHistory } from "../src/history.ts";
import { defaults } from "../src/audio.ts";
import { centered } from "../src/video-layers.ts";
const style = { ...initialStyle, caption: "Judul" };
const base = { ...style, uri: demo, start: 0, end: 4000, duration: 4000 };
const source = projectSchema.parse({
  ...base,
  uri: "local:secret.mp4",
  fileName: "secret folder",
  layers: [
    { ...style, id: "one", start: 500, end: 1500 },
    { ...style, id: "two", caption: "secret sentence", start: 2000, end: 3500 },
  ],
  images: [
    {
      uri: "image:secret.png",
      x: 0.4,
      y: 0.6,
      width: 0.32,
      rotation: 12,
      aspect: 1,
      start: 0,
      end: 4000,
    },
  ],
  effects: [{ kind: "shake", start: 200, end: 900, intensity: 0.6 }],
  layerMotion: { enter: { kind: "pop", intensity: 1, duration: 400 } },
  audio: {
    source: {
      ...defaults,
      sound: { preset: "phone", mix: 0.5, noise: "soft" },
    },
  },
  subtitles: {
    timeline: "secret timeline",
    duration: 4000,
    cues: [[0, 500, "secret transcript"]],
    style,
  },
  transform: { ...centered, x: 0.34 },
});
const example = {
  caption: "Contoh",
  position: "Tengah",
  color: "#FFFFFF",
  size: 20,
};
test("Versioned template saves reusable settings without private media or recognized speech", () => {
  const edit = captureEdit(source, example, "one");
  const raw = JSON.stringify({
    version: 2,
    title: "Gaya",
    style: example,
    edit,
  });
  assert.ok(!raw.includes("secret"));
  assert.equal(
    savedTemplateSchema.parse(JSON.parse(raw)).edit.texts[1].style.caption,
    "Teks 2",
  );
  assert.equal(
    captureEdit(source, example, "one", true).texts[1].style.caption,
    "secret sentence",
  );
  assert.ok(
    !savedTemplateSchema.safeParse({
      ...JSON.parse(raw),
      edit: { ...edit, uri: source.uri },
    }).success,
  );
  assert.equal(
    savedTemplateSchema.parse({ version: 1, title: "Lama", style: example })
      .version,
    1,
  );
});
test("Applying a combination adapts timing, retains media and text, and is one undo step", () => {
  const edit = captureEdit(source, example, "one");
  const target = projectSchema.parse({
    ...base,
    caption: "Tujuan",
    duration: 8000,
    end: 8000,
    images: [{ ...source.images[0], uri: "image:new.png", rotation: 0 }],
  });
  const result = applyEdit(target, edit);
  assert.equal(result.images[0].uri, "image:new.png");
  assert.equal(result.images[0].rotation, 12);
  assert.equal(result.layers[0].caption, "Tujuan");
  assert.equal(result.layers[0].position, "Tengah");
  assert.equal(result.layers[0].start, 1000);
  assert.equal(result.layers[1].end, 7000);
  assert.equal(result.effects[0].end, 1800);
  assert.equal(result.layerMotion.enter.kind, "pop");
  assert.equal(result.audio.source.sound.preset, "phone");
  assert.equal(result.subtitleDefaults.style.size, 20);
  assert.equal(result.subtitles, undefined);
  const state = editorHistory(initialHistory(target), {
    type: "edit",
    patch: result,
  });
  assert.deepEqual(editorHistory(state, { type: "undo" }).doc, target);
});
test("Applying preset to shorter cuts preserves destination cues, slots, and valid text IDs", () => {
  const edit = captureEdit(source, example, "one");
  const target = projectSchema.parse({
    ...base,
    layers: [{ ...style, id: "template-1", start: 0, end: 2000 }],
    speed: 2,
    subtitles: source.subtitles,
  });
  const result = applyEdit(target, edit);
  assert.equal(result.layers[1].end, 1750);
  assert.notEqual(result.layers[0].id, result.layers[1].id);
  assert.equal(result.images, undefined);
  assert.deepEqual(result.subtitles.cues, target.subtitles.cues);
});

test("Version 3 rebuilds a new project with replacement media and no transcript", () => {
  const edit = captureProjectEdit(source, example, "one");
  const raw = JSON.stringify({
    version: 3,
    title: "Proyek",
    style: example,
    edit,
  });
  assert.ok(!raw.includes("secret"));
  const saved = savedTemplateSchema.parse(JSON.parse(raw));
  assert.deepEqual(projectSlots(saved.edit), {
    videos: 1,
    images: 1,
    pip: 0,
    tracks: 0,
  });
  assert.throws(() => applyEdit(base, saved.edit), RangeError);
  const donor = projectSchema.parse({
    ...base,
    end: 2000,
    duration: 2000,
    images: [{ ...source.images[0], end: 2000, uri: "image:other.png" }],
  });
  const result = applyEdit(donor, saved.edit);
  assert.equal(result.uri, demo);
  assert.equal(result.images[0].uri, "image:other.png");
  assert.equal(result.layers[0].caption, "Contoh");
  assert.equal(result.layers[1].caption, "Teks 2");
  assert.equal(result.layers[0].start, 250);
  assert.equal(result.effects[0].end, 450);
  assert.equal(result.transform.x, 0.34);
  assert.equal(result.audio.source.sound.preset, "phone");
  assert.equal(result.subtitles, undefined);
  assert.deepEqual(result.subtitleDefaults.style, source.subtitles.style);
  assert.equal(donor.layers, undefined);
  assert.equal(
    savedTemplateSchema.safeParse({
      ...saved,
      edit: { ...edit, visual: { ...edit.visual, duration: 1 } },
    }).success,
    false,
  );
});
test("Project templates with no captions never add cover text to the timeline", () => {
  const doc = projectSchema.parse({ ...base, layers: [], caption: "" });
  const result = applyEdit(base, captureProjectEdit(doc, example));
  assert.equal(result.caption, "");
  assert.deepEqual(result.layers, []);
});

test("Gaming template links the facecam to replacement footage and retimes mixed audio", () => {
  const facecam = { left: 0.1, top: 0.1, right: 0.4, bottom: 0.4 };
  const track = {
    ...defaults,
    uri: "audio:secret.wav",
    name: "secret",
    duration: 3000,
    start: 1000,
    peaks: [],
  };
  const gaming = projectSchema.parse({
    ...source,
    images: [],
    pip: [
      {
        uri: source.uri,
        transform: centered,
        start: 0,
        end: 4000,
        offset: 0,
        facecam,
      },
    ],
    audio: { source: defaults, ducking: true, track },
  });
  const edit = captureProjectEdit(gaming, example, "one");
  assert.doesNotMatch(JSON.stringify(edit), /secret/);
  assert.deepEqual(projectSlots(edit), {
    videos: 1,
    pip: 0,
    images: 0,
    tracks: 1,
  });
  const donor = projectSchema.parse({
    ...base,
    uri: "local:replacement.mp4",
    duration: 2000,
    end: 2000,
    audio: {
      source: defaults,
      track: { ...track, uri: "audio:new.wav", name: "New", start: 0 },
    },
  });
  const restored = applyEdit(donor, edit);
  assert.deepEqual(restored.pip[0].facecam, facecam);
  assert.equal(restored.pip[0].uri, donor.uri);
  assert.equal(restored.pip[0].end, 2000);
  assert.equal(restored.audio.track.uri, "audio:new.wav");
  assert.equal(restored.audio.track.start, 500);
  assert.equal(restored.audio.ducking, true);
  assert.doesNotMatch(JSON.stringify(restored), /secret/);
});
