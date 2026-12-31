import { test } from "node:test";
import assert from "node:assert/strict";
import { homeLayout } from "../src/home-layout.ts";

test("home leaves a visible cue for the next project, even at 130% text", () => {
  for (const width of [320, 360, 375, 390, 412, 600, 800]) {
    for (const scale of [1, 1.3, 2]) {
      const { gutter, cardWidth, templateWidth, railGap } = homeLayout(
        width,
        scale,
      );
      const inner = width - 2 * gutter;
      assert.ok(cardWidth + railGap < inner);
      assert.ok(cardWidth >= 250);
      assert.ok(templateWidth + railGap < inner);
      if (scale === 1) assert.ok(templateWidth * 2 + railGap <= inner);
    }
  }
});

test("large text gets wider tiles without changing section edges", () => {
  const normal = homeLayout(360, 1);
  const large = homeLayout(360, 1.3);
  assert.equal(normal.gutter, large.gutter);
  assert.ok(normal.cardWidth < large.cardWidth);
  assert.ok(normal.templateWidth < large.templateWidth);
});
