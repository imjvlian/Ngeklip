import test from "node:test";
import assert from "node:assert/strict";
import {
  captureAudio,
  restoreAudio,
  templateAudioSchema,
} from "../src/template-audio.ts";
import {
  audioTracks,
  defaults,
  MAX_TRACKS,
  sourceGain,
  trackGain,
} from "../src/audio.ts";

const track = {
  ...defaults,
  uri: "audio:private.wav",
  name: "Private take",
  duration: 8000,
  start: 1200,
  inPoint: 3500,
  outPoint: 6000,
  peaks: [0, 0.5],
  beats: [123, 751],
  beatsHidden: true,
  origin: "Ngeklip",
  catalog: {
    id: "bell",
    name: "Bell",
    type: "sound",
    category: "SFX",
    creator: "Studio",
    version: 1,
    license: "CC0-1.0",
    sha256: "a".repeat(64),
  },
};
const replacement = {
  ...defaults,
  uri: "audio:fresh.wav",
  name: "Fresh",
  duration: 9000,
  start: 0,
  peaks: [0.1, 0.9],
  beats: [700],
};

test("template audio contains only editable controls and rejects embedded media", () => {
  const layout = captureAudio({ source: defaults, track });
  assert.deepEqual(JSON.parse(JSON.stringify(layout)), {
    source: defaults,
    tracks: [
      {
        ...defaults,
        start: 1200,
        inPoint: 3500,
        outPoint: 6000,
        beatsHidden: true,
      },
    ],
  });
  for (const patch of [
    { name: track.name },
    { uri: track.uri },
    { catalog: track.catalog },
    { peaks: [] },
    { beats: [] },
    { sound: { preset: "room", noise: "off", mix: 0.1, name: track.name } },
    { inPoint: 6000 },
    { start: -1 },
  ]) {
    const tracks = [{ ...layout.tracks[0], ...patch }];
    assert.equal(
      templateAudioSchema.safeParse({ ...layout, tracks }).success,
      false,
    );
  }
});

test("multi-track controls and voice ducking survive a JSON round trip", () => {
  const source = {
    ...defaults,
    volume: 0.7,
    sound: { preset: "bass", noise: "off", mix: 0.2 },
  };
  const voice = {
    ...track,
    kind: "voice",
    sound: { preset: "clarity", noise: "soft", mix: 0.8 },
    fadeIn: 250,
    fadeOut: 350,
    volume: 0.5,
  };
  const music = { ...replacement, kind: "music" };
  const original = { source, tracks: [voice, music], ducking: true };
  const layout = JSON.parse(JSON.stringify(captureAudio(original)));
  const next = restoreAudio(layout, [
    replacement,
    { ...voice, duration: 9500 },
  ]);
  const [a, b] = audioTracks(next);
  assert.deepEqual(next.source, source);
  assert.equal(a.name, replacement.name);
  assert.equal(a.uri, replacement.uri);
  assert.equal(a.catalog, undefined);
  assert.deepEqual(a.peaks, replacement.peaks);
  assert.deepEqual(a.beats, replacement.beats);
  assert.equal(a.beatsHidden, true);
  assert.deepEqual(a.sound, voice.sound);
  assert.equal(b.sound, undefined);
  assert.equal(b.beatsHidden, undefined);
  assert.equal(b.kind, "music");
  assert.deepEqual(b.catalog, track.catalog);
  assert.equal(b.outPoint, 9000);
  for (const ms of [0, 1199, 1300, 2600, 3600, 3950, 4100, 9000]) {
    assert.equal(sourceGain(next, ms, 9500), sourceGain(original, ms, 9500));
    assert.equal(
      trackGain(next, a, ms, 9500),
      trackGain(original, voice, ms, 9500),
    );
    assert.equal(
      trackGain(next, b, ms, 9500),
      trackGain(original, music, ms, 9500),
    );
  }
});

test("short replacements keep the timeline onset and use a valid source window", () => {
  const layout = JSON.parse(
    JSON.stringify(captureAudio({ source: defaults, track })),
  );
  for (const [duration, from, to] of [
    [8000, 3500, 6000],
    [5000, 2500, 5000],
    [1200, 0, 1200],
    [1, 0, 1],
  ]) {
    const media = { ...replacement, duration, beats: [], kind: "voice" };
    const next = restoreAudio(layout, [media]).track;
    assert.deepEqual(
      [next.start, next.inPoint, next.outPoint],
      [1200, from, to],
    );
    assert.equal(next.kind, undefined);
    assert.equal(media.kind, "voice");
  }
});

test("empty mix, muted tracks, slot count and uniqueness follow project constraints", () => {
  const source = { ...defaults, muted: true };
  assert.deepEqual(audioTracks(restoreAudio(captureAudio({ source }), [])), []);
  const tracks = Array.from({ length: MAX_TRACKS }, (_, i) => ({
    ...replacement,
    uri: "audio:take" + i + ".wav",
    muted: i === 0,
  }));
  const layout = captureAudio({ source, tracks });
  assert.equal(restoreAudio(layout, tracks).tracks[0].muted, true);
  assert.throws(() => restoreAudio(layout, tracks.slice(1)), RangeError);
  assert.throws(() => restoreAudio(layout, [...tracks, track]), RangeError);
  assert.throws(() =>
    restoreAudio(
      layout,
      tracks.map(() => replacement),
    ),
  );
  assert.throws(() => captureAudio({ source, tracks: [...tracks, track] }));
});
