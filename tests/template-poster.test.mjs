import test from "node:test";
import assert from "node:assert/strict";
import { templatePoster } from "../src/template-poster.ts";

function setup(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const visible = [];
  const requests = [];
  const frame = { release: t.mock.fn() };
  const result = Promise.withResolvers();
  const player = {
    generateThumbnailsAsync(...args) {
      requests.push(args);
      return result.promise;
    },
  };
  const cancel = templatePoster(player, 2614, (f) => visible.push(f));
  return { visible, requests, cancel, frame, result };
}

test("a normal first frame skips the poster decoder", (t) => {
  const { requests, cancel } = setup(t);
  t.mock.timers.tick(449);
  cancel();
  t.mock.timers.tick(1000);
  assert.deepEqual(requests, []);
});
test("paused template receives a single bounded still at its source timestamp", async (t) => {
  const { visible, requests, cancel, frame, result } = setup(t);
  t.mock.timers.tick(450);
  result.resolve([frame]);
  await result.promise;
  t.mock.timers.tick(10000);
  assert.deepEqual(requests, [[[2.614], { maxWidth: 360, maxHeight: 640 }]]);
  assert.deepEqual(visible, [frame]);
  cancel();
  cancel();
  assert.deepEqual(visible, [frame, undefined]);
  assert.equal(frame.release.mock.callCount(), 1);
});
test("a poster arriving after navigation or playback is released without display", async (t) => {
  const { visible, cancel, frame, result } = setup(t);
  t.mock.timers.tick(600);
  cancel();
  result.resolve([frame]);
  await result.promise;
  assert.equal(frame.release.mock.callCount(), 1);
  assert.deepEqual(visible, []);
});
test("a decoder failure does not block subsequent playback", async (t) => {
  const { visible, cancel, result } = setup(t);
  t.mock.timers.tick(450);
  result.reject(new Error("no frame"));
  await result.promise.catch(() => {});
  cancel();
  assert.deepEqual(visible, []);
});
