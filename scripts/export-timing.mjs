// generate creates a seven-second source for the senja and pulse export checks.
// generate-long creates a 30-minute source with a moving bar and AV markers.
// generate-5m and check-5m use 1080p at 30 fps for background export.
// check-long samples four seconds near the beginning, middle and end.
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
const [mode, path] = process.argv.slice(2);
if (
  !path ||
  ![
    "generate",
    "senja",
    "pulse",
    "generate-long",
    "check-long",
    "generate-5m",
    "check-5m",
  ].includes(mode)
) {
  throw Error(
    "Usage: node scripts/export-timing.mjs generate|senja|pulse|generate-long|check-long|generate-5m|check-5m video.mp4",
  );
}
function ffmpeg(...args) {
  const p = spawnSync(
    process.env.FFMPEG || "ffmpeg",
    ["-nostdin", "-hide_banner", ...args],
    { maxBuffer: 8 * 1024 * 1024 },
  );
  if (p.error) throw p.error;
  if (p.status !== 0) throw Error(p.stderr.toString().slice(-800));
  return p;
}
const five = mode === "generate-5m" || mode === "check-5m";
if (mode === "generate" || mode === "generate-long" || mode === "generate-5m") {
  const long = mode === "generate-long" || five;
  const seconds = five ? 300 : long ? 1800 : 7;
  ffmpeg(
    "-n",
    "-f",
    "lavfi",
    "-i",
    five
      ? "color=c=0x183450:s=1920x1080:r=30:d=300[bg];color=c=0xEC3FA2:s=144x1080:r=30:d=300[bar];[bg][bar]overlay=x='mod(t*444,1776)'"
      : long
        ? "color=c=0x183450:s=1280x720:r=24:d=1800[bg];color=c=0xEC3FA2:s=96x720:r=24:d=1800[bar];[bg][bar]overlay=x='mod(t*296,1184)':y=0"
        : "color=c=0x183450:s=360x640:r=60:d=7",
    "-f",
    "lavfi",
    "-i",
    "aevalsrc=if(lt(mod(t+0.5\\,1)\\,0.035)\\,0.35*sin(2*PI*880*t)\\,0):s=48000:d=" +
      seconds,
    "-vf",
    long
      ? "drawbox=color=white:t=fill:enable='lt(mod(t+0.5,1),0.1)'"
      : "drawbox=x=0:y=0:w=360:h=640:color=white:t=fill:enable='lt(mod(t+0.5,1),0.1)',drawbox=x=35:y=270:w=290:h=100:color=0xEC3FA2:t=fill",
    "-pix_fmt",
    "yuv420p",
    "-c:v",
    "libx264",
    ...(long ? ["-preset", "veryfast"] : []),
    "-bf",
    "3",
    "-g",
    five ? "60" : long ? "48" : "120",
    "-crf",
    "22",
    "-c:a",
    "aac",
    "-movflags",
    "+faststart",
    path,
  );
} else {
  for (const start of five
    ? [0, 150, 296]
    : mode === "check-long"
      ? [0, 900, 1796]
      : [0]) {
    checkWindow(start);
  }
}
function checkWindow(start) {
  const long = mode === "check-long" || five;
  const input = long
    ? ["-ss", String(start), "-t", "4", "-i", path]
    : ["-copyts", "-i", path];
  const log = ffmpeg(
    ...input,
    "-vf",
    "scale=36:64,format=gray,showinfo",
    "-an",
    "-f",
    "null",
    "-",
  ).stderr.toString();
  const frames = [...log.matchAll(/pts_time:([\d.-]+).*?mean:\[(\d+)/g)].map(
    (m) => ({ ms: Number(m[1]) * 1000, bright: Number(m[2]) > 150 }),
  );
  const rate = five || mode === "pulse" ? 30 : 24;
  const last = frames.at(-1)?.ms;
  console.log({
    start,
    frames: frames.length,
    lastMs: last,
    tailMs: 4000 - last,
  });
  assert.match(
    log,
    five
      ? /Duration: 00:05:00\.0[0-4]/
      : long
        ? /Duration: 00:30:00\.0[0-4]/
        : /Duration: 00:00:04\.0[0-4]/,
  );
  assert.equal(frames.length, rate * 4);
  for (const [i, f] of frames.entries()) {
    assert.ok(
      Math.abs(f.ms - (i * 1000) / rate) < 1,
      "Unexpected timestamp at frame " + i,
    );
  }
  if (mode === "pulse" || long) {
    const audio = ffmpeg(
      ...input,
      "-vn",
      "-af",
      "aresample=48000:async=0:first_pts=0",
      "-ac",
      "1",
      "-f",
      "s16le",
      "-",
    ).stdout;
    const flashes = frames.filter((f, i) => f.bright && !frames[i - 1]?.bright);
    const clicks = [];
    for (let i = 0; i < audio.length; i += 2) {
      const ms = i / 96;
      if (
        Math.abs(audio.readInt16LE(i)) > 2000 &&
        ms - (clicks.at(-1) ?? -500) > 150
      )
        clicks.push(ms);
    }
    assert.equal(
      flashes.length,
      4,
      `Expected four flashes at ${start}s, got ${flashes.length}`,
    );
    assert.equal(
      clicks.length,
      4,
      `Expected four clicks at ${start}s, got ${clicks.length}`,
    );
    const offsets = clicks.map((ms, i) => ms - flashes[i].ms);
    console.log({
      audioMinusVideoMs: offsets.map((x) => Number(x.toFixed(2))),
    });
    for (const [i, offset] of offsets.entries()) {
      const marker = start + i + 0.5;
      assert.ok(
        Math.abs(flashes[i].ms - (500 + i * 1000)) < 1,
        `Unexpected flash timing at ${marker}s`,
      );
      assert.ok(
        Math.abs(offset) <= 1000 / rate,
        `AV offset exceeds one frame at ${marker}s (${offset.toFixed(2)} ms)`,
      );
    }
  }
}
