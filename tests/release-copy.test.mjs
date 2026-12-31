import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { UserMessage, userMessage } from "../src/user-message.ts";
import { releaseCopyIssues } from "../scripts/check-release-copy.mjs";

test("release copy excludes development labels and implementation details", () => {
  assert.deepEqual(releaseCopyIssues(), []);
});
test("raw failures never become interface text and cancelled requests stay silent", () => {
  const fallback = "Coba lagi.";
  for (const err of [
    new Error("private"),
    { message: "private" },
    "private",
    null,
  ]) {
    assert.equal(userMessage(err, fallback), fallback);
  }
  for (const text of ["", "Perbarui Ngeklip."])
    assert.equal(userMessage(new UserMessage(text), fallback), text);
});

test("release guard detects JSX, errors, Android dialogs and resources but ignores imports and comments", (t) => {
  const root = mkdtempSync(join(tmpdir(), "ngeklip-copy-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const ui = join(root, "src");
  const android = join(root, "modules/native-video/android/src/main");
  mkdirSync(ui);
  mkdirSync(android, { recursive: true });
  writeFileSync(
    join(ui, "page.tsx"),
    `import foo from "@supabase/example";
 // Expo Go
 <Text accessibilityLabel="Profil demo">Gunakan APK
  terbaru</Text>;
 throw new Error("build Android");`,
  );
  writeFileSync(join(android, "Panel.kt"), 'dialog.setMessage("Expo Go")');
  writeFileSync(
    join(android, "strings.xml"),
    '<string name="label">APK 23C</string>',
  );
  const issues = releaseCopyIssues(root);
  assert.equal(issues.length, 5);
  for (const phrase of [
    "Profil demo",
    "Gunakan APK terbaru",
    "build Android",
    "Expo Go",
    "APK 23C",
  ])
    assert.ok(issues.some((i) => i.includes(phrase)));
});
