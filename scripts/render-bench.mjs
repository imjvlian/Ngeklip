// One explicit export from an already configured Ngeklip export sheet.
// No persistent log, media reads, or changes to project settings.
import { execFileSync, execFile } from "node:child_process";
import { pathToFileURL } from "node:url";

const pkg = "com.imjvlian.ngeklip";
export function exportButton(xml) {
  const nodes = [...xml.matchAll(/<node\s[^>]+>/g)]
    .map(([node]) =>
      Object.fromEntries(
        [...node.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]),
      ),
    )
    .filter((n) => n.package === pkg);
  const buttons = nodes.filter(
    (n) =>
      n.enabled === "true" &&
      n.clickable === "true" &&
      (n["content-desc"] || n.text).endsWith("Simpan ke galeri"),
  );
  if (!nodes.some((n) => n.text === "Ekspor video") || buttons.length !== 1)
    throw Error("Open the export sheet and make sure Save is visible");
  const m = buttons[0].bounds?.match(/^\[(\d+),(\d+)\]\[(\d+),(\d+)\]$/);
  if (!m || +m[3] <= +m[1] || +m[4] <= +m[2])
    throw Error("Invalid button bounds");
  return [Math.floor((+m[1] + +m[3]) / 2), Math.floor((+m[2] + +m[4]) / 2)];
}
export function reading(raw) {
  const stat = raw
    .match(/^\d+ \(.*\) (.+)$/m)?.[1]
    .trim()
    .split(/\s+/);
  const at = Number(raw.match(/^time (\d+)$/m)?.[1]);
  const ticks = Number(stat?.[11]) + Number(stat?.[12]);
  if (!Number.isSafeInteger(at) || !Number.isSafeInteger(ticks))
    throw Error("Device CPU counters or clock unavailable");
  return {
    at,
    ticks,
    chargeUah: Number(raw.match(/^\s*Charge counter:\s*(\d+)/im)?.[1]) || null,
    discharging:
      /^\s*status:\s*3\s*$/m.test(raw) &&
      !/^\s*\w+ powered:\s*true/im.test(raw),
    batteryC: raw.match(/^\s*temperature: (\d+)/m)?.[1] / 10 || null,
    apC: Number(raw.match(/mValue=([\d.]+), mType=0,/)?.[1]) || null,
    thermal: raw.match(/Thermal Status: (\d+)/)?.[1] ?? null,
  };
}
export function report(before, after, hz, stamp) {
  const elapsed = after.at - before.at;
  if (
    !(
      hz > 0 &&
      elapsed > 0 &&
      stamp >= before.at &&
      stamp <= after.at &&
      after.ticks >= before.ticks
    )
  )
    throw Error("Inconsistent device samples");
  const cpuMs = Math.round(((after.ticks - before.ticks) * 1000) / hz);
  return {
    untilPublishMs: stamp - before.at,
    observedSavedMs: elapsed,
    appCpuMs: cpuMs,
    averageCores: +(cpuMs / elapsed).toFixed(2),
    // Whole-device charge over the observation window, including MediaStore latency.
    deviceDrainUah:
      before.discharging &&
      after.discharging &&
      before.chargeUah &&
      after.chargeUah &&
      before.chargeUah > after.chargeUah
        ? before.chargeUah - after.chargeUah
        : null,
    batteryC: [before.batteryC, after.batteryC],
    apC: [before.apC, after.apC],
    thermal: [before.thermal, after.thermal],
  };
}
// A MediaStore query can take over a second. Sample the app separately
// to bound CPU time at the moment the native exporter names the MP4.
export function renderCpu(before, samples, hz, stamp) {
  const end = samples.find((s) => s.at >= stamp);
  if (!end || end.at <= before.at || end.ticks < before.ticks) return null;
  const ms = Math.round((1000 * (end.ticks - before.ticks)) / hz);
  return {
    cpuMs: ms,
    cores: +(ms / (end.at - before.at)).toFixed(2),
    sampleLagMs: end.at - stamp,
  };
}
async function main() {
  const [, , serial, mode] = process.argv;
  if (!serial || !["--check", "--export", "--background"].includes(mode))
    throw Error(
      "Usage: node scripts/render-bench.mjs SERIAL --check|--export|--background",
    );
  const shell = (cmd) =>
    execFileSync("adb", ["-s", serial, "shell", cmd], {
      encoding: "utf8",
      timeout: 20000,
      maxBuffer: 4 * 1024 * 1024,
    }).trim();
  const [x, y] = exportButton(
    execFileSync(
      "adb",
      ["-s", serial, "exec-out", "uiautomator", "dump", "/dev/stdout"],
      { encoding: "utf8", timeout: 20000, maxBuffer: 4 * 1024 * 1024 },
    ),
  );
  const pid = shell("pidof " + pkg);
  const hz = Number(shell("getconf CLK_TCK"));
  if (!/^\d+$/.test(pid) || !(hz > 0))
    throw Error("Missing app process or CPU clock rate");
  const stats =
    'dumpsys battery | grep -Ei "^ *(temperature|charge counter|[a-z]+ powered|status):"; dumpsys thermalservice | grep -E "Thermal Status|mType=0,"';
  const clock = `echo time $(date +%s%3N); cat /proc/${pid}/stat`;
  const query = (stamp) =>
    `content query --uri content://media/external/video/media --projection _display_name:width:height:duration:_size --where "owner_package_name='com.imjvlian.ngeklip' AND is_pending=0 AND _display_name LIKE 'Ngeklip_%.mp4' AND _display_name > 'Ngeklip_${stamp}.mp4'"`;
  const probe = reading(shell(stats + "; " + clock));
  if (!shell(query(probe.at)).includes("No result found"))
    throw Error("MediaStore unavailable or export already running");
  if (mode === "--check") {
    console.log({ x, y, hz, ...probe });
    return;
  }
  const raw = shell(
    `dumpsys window | grep -F mCurrentFocus | grep -Fq '${pkg}/' || exit 1; ${stats}; ${clock}; input tap ${x} ${y}`,
  );
  const before = reading(raw);
  const background = mode === "--background";
  if (background) {
    const services = () => shell("dumpsys activity services " + pkg);
    const started = Date.now();
    while (!services().includes("nativevideo.ExportService")) {
      if (Date.now() - started > 15000)
        throw Error(
          "Export service not confirmed. Check the app before retrying.",
        );
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    shell(
      `dumpsys window | grep -F mCurrentFocus | grep -Fq '${pkg}/' || exit 1; input keyevent HOME`,
    );
    console.log("Home sent", reading(shell(clock)).at - before.at, "ms");
  }
  const samples = [];
  const run = async (cmd) =>
    new Promise((resolve, reject) =>
      execFile(
        "adb",
        ["-s", serial, "shell", cmd],
        { encoding: "utf8", timeout: 20000 },
        (error, result) => (error ? reject(error) : resolve(result)),
      ),
    );
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let active = true;
  const sampling = (async () => {
    while (active) {
      samples.push(reading(await run(clock)));
      await delay(background ? 500 : 100);
    }
  })().catch(() => {
    active = false;
  });
  try {
    const deadline = Date.now() + (background ? 900000 : 180000);
    while (Date.now() < deadline) {
      const row = await run(query(before.at));
      const stamp = row.match(/_display_name=Ngeklip_(\d{13})\.mp4/);
      if (stamp) {
        const after = reading(shell(clock + "; " + stats));
        const when = Number(stamp[1]);
        console.log(
          report(before, after, hz, when),
          renderCpu(before, [...samples, after], hz, when),
          row,
        );
        return;
      }
      if (!row.includes("No result found"))
        throw Error(
          "Unexpected MediaStore response. Check the app before retrying.",
        );
      await delay(background ? 1000 : 200);
    }
    throw Error("Timed out. Check the app before retrying.");
  } finally {
    active = false;
    await sampling;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main();
