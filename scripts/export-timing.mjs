// Generate a 60 fps AV marker fixture, or verify four-second Senja Bergerak
// exports made with the 30 fps cap. No project or gallery access is required.
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
const [mode, path] = process.argv.slice(2);
if (!path || !["generate", "senja", "pulse"].includes(mode)) {
  throw Error(
    "Usage: node scripts/export-timing.mjs generate|senja|pulse video.mp4",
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
if (mode === "generate") {
  ffmpeg(
    "-n",
    "-f",
    "lavfi",
    "-i",
    "color=c=0x183450:s=360x640:r=60:d=7",
    "-f",
    "lavfi",
    "-i",
    "aevalsrc=if(lt(mod(t+0.5\\,1)\\,0.035)\\,0.35*sin(2*PI*880*t)\\,0):s=48000:d=7",
    "-vf",
    "drawbox=x=0:y=0:w=360:h=640:color=white:t=fill:enable='lt(mod(t+0.5,1),0.1)',drawbox=x=35:y=270:w=290:h=100:color=0xEC3FA2:t=fill",
    "-pix_fmt",
    "yuv420p",
    "-c:v",
    "libx264",
    "-bf",
    "3",
    "-g",
    "120",
    "-crf",
    "22",
    "-c:a",
    "aac",
    "-movflags",
    "+faststart",
    path,
  );
} else {
  const log = ffmpeg(
    "-copyts",
    "-i",
    path,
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
  const rate = mode === "senja" ? 24 : 30;
  const last = frames.at(-1)?.ms;
  console.log({ frames: frames.length, lastMs: last, tailMs: 4000 - last });
  assert.match(log, /Duration: 00:00:04\.0[0-4]/);
  assert.equal(frames.length, rate * 4);
  for (const [i, f] of frames.entries()) {
    assert.ok(
      Math.abs(f.ms - (i * 1000) / rate) < 1,
      "Unexpected timestamp at frame " + i,
    );
  }
  if (mode === "pulse") {
    const audio = ffmpeg(
      "-copyts",
      "-i",
      path,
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
    assert.equal(flashes.length, 4);
    assert.equal(clicks.length, 4);
    const offsets = clicks.map((ms, i) => ms - flashes[i].ms);
    console.log({
      audioMinusVideoMs: offsets.map((x) => Number(x.toFixed(2))),
    });
    for (const [i, offset] of offsets.entries()) {
      assert.ok(Math.abs(flashes[i].ms - (500 + i * 1000)) < 1);
      assert.ok(Math.abs(offset) <= 1000 / rate, "AV offset exceeds one frame");
    }
  }
}
