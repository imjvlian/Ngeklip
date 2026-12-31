// Run after :app:assembleRelease. Debug builds do not exercise R8.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const build = new URL("../android/app/build/", import.meta.url);
const read = (path) => readFileSync(new URL(path, build), "utf8");
const manifest = read(
  "intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml",
);
const names = [
  ...manifest.matchAll(
    /android:name="com\.google\.firebase\.components:(com\.google\.mlkit\.[\w.]+Registrar)"/g,
  ),
].map((m) => m[1]);
for (const required of ["FaceRegistrar", "SegmentationRegistrar"]) {
  assert(
    names.some((name) => name.endsWith("." + required)),
    "Missing ML Kit component " + required,
  );
}
const kept = new Set(read("outputs/mapping/release/seeds.txt").split(/\r?\n/));
const missing = names.filter(
  (name) =>
    !kept.has(name) || !kept.has(name + ": " + name.split(".").at(-1) + "()"),
);
assert.deepEqual(
  missing,
  [],
  "Registrar classes and public no-arg constructors must be kept for reflection",
);
console.log("ML Kit release registrars verified:", names.length);
