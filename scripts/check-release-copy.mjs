import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const internal =
  /\b(?:APK|Expo Go|Metro bundler|build Android|build rilis|build terbaru|build debug|versi pengembang|profil demo|template demo|demo lokal|demo Senja|aktivitas demo|laporan demo|debug|backend|mock|dummy|placeholder|pengembangan|yt-dlp|FFmpeg|Media3|Kotlin|Supabase|SQLite|modul (?:YouTube|ekspor)|YT0\d|bertiming|belum dikonfigurasi|tahap \d+[A-Z]?)\b|\((?:402|403|429)\)|\b(?:NullPointerException|ERR_[A-Z_]+)\b/i;
export function releaseCopyIssues(project = ".") {
  const found = [];
  function check(file, line, value) {
    // Privacy disclosures identify the account and advertising providers.
    const text =
      file === join(project, "src", "legal.ts")
        ? value.replace(/\b(?:Supabase|Unity LevelPlay)\b/g, "provider")
        : value;
    const copy = text.replace(/\s+/g, " ").trim();
    const adDiagnostics =
      !file.endsWith("ads-test-settings.tsx") &&
      /\b(?:LevelPlay|uji iklan|pengujian (?:Rewarded|Interstitial)|sudah terdaftar, tonton|iklan siap · matikan)\b/i.test(
        copy,
      );
    if (internal.test(copy) || adDiagnostics)
      found.push(file + ":" + line + " " + copy.slice(0, 100));
  }
  for (const f of readdirSync(join(project, "src"), { recursive: true })) {
    if (!/\.tsx?$/.test(f)) continue;
    const file = join(project, "src", f);
    const tree = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(n) {
      if (
        ts.isJsxText(n) ||
        ts.isStringLiteralLike(n) ||
        ts.isTemplateLiteralToken(n)
      ) {
        const p = n.parent;
        if (
          ts.isImportDeclaration(p) ||
          ts.isExportDeclaration(p) ||
          ts.isLiteralTypeNode(p)
        )
          return;
        if (
          ts.isStringLiteralLike(n) &&
          /^(?:https?:|\.{1,2}\/|@[a-z])/.test(n.text)
        )
          return;
        check(
          file,
          tree.getLineAndCharacterOfPosition(n.getStart(tree)).line + 1,
          n.text,
        );
      }
      ts.forEachChild(n, visit);
    }
    visit(tree);
  }
  const root = join(project, "modules/native-video/android/src/main");
  for (const f of readdirSync(root, { recursive: true })) {
    const file = join(root, f);
    if (!/\.kt$|strings\.xml$/.test(f)) continue;
    const source = readFileSync(file, "utf8");
    const pattern = f.endsWith(".kt")
      ? /"((?:[^"\\\n]|\\.)*)"/g
      : /<string\b[^>]*>([^<]*)<\/string>/g;
    for (const m of source.matchAll(pattern)) {
      if (
        f.endsWith(".kt") &&
        !/\s/.test(m[1]) &&
        !/(?:set\w+|NotificationChannel)\([^)]*$/.test(
          source.slice(Math.max(0, m.index - 70), m.index),
        )
      )
        continue;
      check(file, source.slice(0, m.index).split("\n").length, m[1]);
    }
  }
  return found;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const issues = releaseCopyIssues();
  if (issues.length) {
    console.error("Check release text before packaging Ngeklip", ...issues);
    process.exitCode = 1;
  } else console.log("Ngeklip release copy OK");
}
