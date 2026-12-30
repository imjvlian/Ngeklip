import { test } from "node:test";
import assert from "node:assert/strict";
import { readMode, resolveMode, palettes } from "../src/theme.ts";

test("system is the default and follows device changes", () => {
  assert.equal(readMode(null), "system");
  assert.equal(readMode("invalid"), "system");
  assert.equal(resolveMode("system", "dark"), "dark");
  assert.equal(resolveMode("system", "light"), "light");
  assert.equal(resolveMode("system", null), "light");
});
test("explicit appearance overrides system preference", () => {
  assert.equal(resolveMode(readMode("dark"), "light"), "dark");
  assert.equal(resolveMode(readMode("light"), "dark"), "light");
});

function luminance(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((channel) => {
      const c = parseInt(channel, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
for (const [key, colors] of Object.entries(palettes)) {
  test(key + " theme text contrast", () => {
    for (const background of ["page", "card", "button"]) {
      for (const foreground of ["text", "muted", "error", "accent"]) {
        const a = luminance(colors[background]),
          b = luminance(colors[foreground]);
        assert.ok(
          (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5,
          foreground + " on " + background,
        );
      }
    }
  });
}
