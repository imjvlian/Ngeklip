import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

test("silent Android previews disable audio decoding and tolerate missing memory readings", async () => {
  const mocks = new Map([
    ["react-native", 'export const Platform={OS:"android"}'],
    [
      "./ai-client",
      'export const api={speechMemory(){throw new Error("Unavailable")}}',
    ],
  ]);
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (name === "./preferences") return next("./preferences.ts", context);
      if (!mocks.has(name)) return next(name, context);
      return {
        shortCircuit: true,
        url: "data:text/javascript," + encodeURIComponent(mocks.get(name)),
      };
    },
  });
  const { silentPreview, deviceBuffer } =
    await import("../src/preview-player.ts").finally(() => hooks.deregister());
  for (const role of ["layer", "probe"]) {
    const p = { muted: false, audioTrack: { id: 1 } };
    silentPreview(p, role);
    assert.equal(p.muted, true);
    assert.equal(p.audioTrack, null);
    assert.equal(
      p.bufferOptions.maxBufferBytes,
      (role === "layer" ? 2 : 1) * 1048576,
    );
  }
  assert.equal(deviceBuffer("main", "Seimbang").maxBufferBytes, 8 * 1048576);
});
