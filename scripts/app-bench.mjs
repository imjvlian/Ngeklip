import { execFileSync } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { tabs } from "../src/navigation.ts";

const app = "com.imjvlian.ngeklip";
export function navigation(xml, selected) {
  const entries = new Map();
  for (const [tag] of xml.matchAll(/<node [^>]+>/g)) {
    const attr = (k) => tag.match(new RegExp(" " + k + '="([^"]*)"'))?.[1];
    if (
      attr("package") !== app ||
      attr("enabled") !== "true" ||
      attr("clickable") !== "true"
    )
      continue;
    const tab = tabs.find(
      ([id, label]) =>
        attr("resource-id") === "tab-" + id && attr("content-desc") === label,
    );
    if (!tab) continue;
    const [name] = tab;
    const rect = attr("bounds")
      ?.match(/^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/)
      ?.slice(1)
      .map(Number);
    if (
      !rect ||
      rect[2] <= rect[0] ||
      rect[3] <= rect[1] ||
      entries.has(name) ||
      attr("selected") !== String(selected === name)
    )
      throw Error("Posisi atau tab aktif berubah");
    entries.set(name, [
      Math.floor((rect[0] + rect[2]) / 2),
      Math.floor((rect[1] + rect[3]) / 2),
    ]);
  }
  if (entries.size !== tabs.length) throw Error("Lima tab belum tersedia");
  return entries;
}
function metric(raw, pattern) {
  const match = raw.match(pattern);
  if (!match) throw Error("Metrik Android tidak tersedia");
  return Number(match[1]);
}
export function frameStats(raw) {
  const frames = metric(raw, /Total frames rendered:\s*(\d+)/);
  const slow = metric(raw, /Janky frames:\s*(\d+)/);
  if (!frames || slow > frames) throw Error("Sampel frame tidak valid");
  return { frames, slow, p95ms: metric(raw, /95th percentile:\s*(\d+)ms/) };
}
export function coldStart(raw) {
  if (!/Status: ok\b/.test(raw) || !/LaunchState: COLD\b/.test(raw))
    throw Error("Bukan peluncuran dingin");
  return metric(raw, /TotalTime:\s*(\d+)/);
}
function device(serial) {
  if (!/^[\w.-]+$/.test(serial ?? "")) throw Error("Pilih satu nomor seri ADB");
  const adb = (...args) =>
    execFileSync("adb", ["-s", serial, ...args], {
      encoding: "utf8",
      timeout: 25000,
      maxBuffer: 4194304,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
  const shell = (...args) => adb("shell", ...args);
  return { adb, shell };
}

function installedBuild({ shell }) {
  const paths = shell("pm", "path", app).trim().split(/\r?\n/);
  const apk = paths[0].match(/^package:(\/data\/app\/[\w~=.\/-]+\/base\.apk)$/);
  if (paths.length !== 1 || !apk) throw Error("Perlu satu APK mandiri");
  return shell("sha256sum", apk[1]).trim().split(/\s+/)[0];
}

export function checkPair(first, second, a, b) {
  if (!first || !second || first === second)
    throw Error("Pilih dua perangkat berbeda");
  if (!/^[a-f0-9]{64}$/i.test(a) || a !== b)
    throw Error("APK kedua perangkat belum cocok");
}

export function summary(cold, samples) {
  const order = [...tabs.slice(1), tabs[0]].map(([name]) => name);
  if (
    cold.length !== 3 ||
    cold.some((ms) => !Number.isFinite(ms) || ms <= 0) ||
    samples.length !== order.length * 2 ||
    samples.some(
      ({ name, round, frames, slow, pssMiB, p95ms }, i) =>
        name !== order[i % order.length] ||
        round !== 1 + Math.floor(i / order.length) ||
        ![frames, slow, pssMiB, p95ms].every(Number.isFinite) ||
        frames <= 0 ||
        slow < 0 ||
        slow > frames ||
        pssMiB <= 0 ||
        p95ms < 0,
    )
  )
    throw Error("Sampel tidak lengkap atau tidak valid");
  return [1, 2].map((round) => {
    const rows = samples.filter((s) => s.round === round);
    const frames = rows.reduce((sum, s) => sum + s.frames, 0);
    const slow = rows.reduce((sum, s) => sum + s.slow, 0);
    return {
      round,
      medianColdMs: [...cold].sort((a, b) => a - b)[1],
      frames,
      slow,
      slowPct: +((100 * slow) / frames).toFixed(2),
      worstTabP95ms: Math.max(...rows.map((s) => s.p95ms)),
      maxSamplePssMiB: Math.max(...rows.map((s) => s.pssMiB)),
    };
  });
}

async function measure({ adb, shell }) {
  const cold = [];
  const samples = [];
  const ram = () =>
    Math.round(
      metric(shell("dumpsys", "meminfo", app), /TOTAL PSS:\s*(\d+)/) / 1024,
    );
  const read = (name) =>
    navigation(adb("exec-out", "uiautomator", "dump", "/dev/stdout"), name);
  const model = shell("getprop", "ro.product.model").trim();
  console.log("Model", model);
  let bar;
  for (let i = 0; i < 3; i++) {
    const ms = coldStart(
      shell("am", "start", "-S", "-W", "-n", app + "/.MainActivity"),
    );
    await pause(4000);
    bar = read("index");
    cold.push(ms);
    console.log("Cold", ms, "ms, PSS", ram(), "MiB");
  }
  for (let round = 1; round <= 2; round++) {
    for (const [name] of [...tabs.slice(1), tabs[0]]) {
      const [x, y] = bar.get(name);
      if (
        !shell("dumpsys", "window")
          .split("\n")
          .some(
            (line) =>
              line.includes("mCurrentFocus=") &&
              line.includes(app + "/" + app + ".MainActivity"),
          )
      )
        throw Error("Fokus Ngeklip tidak terkonfirmasi");
      shell("dumpsys", "gfxinfo", app, "reset");
      shell("input", "tap", String(x), String(y));
      await pause(2000);
      const stats = frameStats(shell("dumpsys", "gfxinfo", app));
      bar = read(name);
      const sample = { round, name, ...stats, pssMiB: ram() };
      samples.push(sample);
      console.log(sample);
    }
  }
  return summary(cold, samples).map((row) => ({ model, ...row }));
}

async function main(args) {
  if (args.length === 1 && args[0] !== "--pair")
    return console.table(await measure(device(args[0])));
  if (args.length !== 3 || args[0] !== "--pair")
    throw Error("Gunakan --pair SERI_OPPO SERI_SAMSUNG");
  const [, first, second] = args;
  const a = device(first);
  const b = device(second);
  const hash = installedBuild(a);
  checkPair(first, second, hash, installedBuild(b));
  console.log("APK SHA-256", hash);
  const firstRows = await measure(a);
  checkPair(first, second, hash, installedBuild(b));
  const secondRows = await measure(b);
  checkPair(first, second, hash, installedBuild(a));
  checkPair(first, second, hash, installedBuild(b));
  console.table([...firstRows, ...secondRows]);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.cmd ? "ADB tidak merespons" : e.message);
    process.exitCode = 1;
  });
