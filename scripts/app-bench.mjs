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
async function measure(serial) {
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
  const ram = () =>
    Math.round(
      metric(shell("dumpsys", "meminfo", app), /TOTAL PSS:\s*(\d+)/) / 1024,
    );
  const read = (name) =>
    navigation(adb("exec-out", "uiautomator", "dump", "/dev/stdout"), name);
  console.log("Model", shell("getprop", "ro.product.model").trim());
  let bar;
  for (let i = 0; i < 3; i++) {
    const ms = coldStart(
      shell("am", "start", "-S", "-W", "-n", app + "/.MainActivity"),
    );
    await pause(4000);
    bar = read("index");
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
      console.log(round, name, { ...stats, pssMiB: ram() });
    }
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  measure(process.argv[2]).catch((e) => {
    console.error(e.cmd ? "ADB tidak merespons" : e.message);
    process.exitCode = 1;
  });
