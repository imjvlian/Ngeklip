import { snapRotation } from "../src/caption-transform.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { snapAxis, fitScale, wrapAngle } from "../src/caption-transform.ts";

test("snap the center within five canvas points and retain a reachable caption", () => {
  assert.equal(snapAxis(0.52, 200), 0.5);
  assert.equal(snapAxis(0.52, 400), 0.52);
  assert.equal(snapAxis(-1, 200), 0.04);
  assert.equal(snapAxis(2, 200), 0.96);
});

test("two-finger transforms stay in the supported scale and rotation ranges", () => {
  assert.equal(fitScale(0.1), 0.4);
  assert.equal(fitScale(4), 3);
  assert.equal(fitScale(1.2), 1.2);
  assert.equal(wrapAngle(181), -179);
  assert.equal(wrapAngle(-181), 179);
  assert.equal(wrapAngle(719), 0);
});

test("rotation guides snap within two degrees and leave intermediate angles editable", () => {
  for (const angle of [-135, -90, -45, 0, 45, 90, 135]) {
    assert.equal(snapRotation(angle - 2), angle);
    assert.equal(snapRotation(angle + 2), angle);
    assert.equal(snapRotation(angle + 3), angle + 3);
  }
  assert.equal(snapRotation(179), -180);
  assert.equal(snapRotation(-181), -180);
});
