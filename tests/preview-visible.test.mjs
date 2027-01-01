import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

test("preview needs both an active app and a focused screen and removes its listener", async (t) => {
  const listeners = new Set();
  let subscribe;
  const env = (globalThis.previewEnv = {
    focused: true,
    store(register, read) {
      subscribe = register;
      return read();
    },
    app: {
      currentState: "active",
      addEventListener(name, listener) {
        assert.equal(name, "change");
        listeners.add(listener);
        return { remove: () => listeners.delete(listener) };
      },
    },
  });
  t.after(() => {
    delete globalThis.previewEnv;
  });
  const mocks = new Map([
    [
      "expo-router",
      "export const useIsFocused=()=>globalThis.previewEnv.focused",
    ],
    ["react-native", "export const AppState=globalThis.previewEnv.app"],
    ["react", "export const useSyncExternalStore=globalThis.previewEnv.store"],
  ]);
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (!mocks.has(name)) return next(name, context);
      return {
        shortCircuit: true,
        url: "data:text/javascript," + encodeURIComponent(mocks.get(name)),
      };
    },
  });
  const { usePreviewVisible } =
    await import("../src/screens/use-preview-visible.ts").finally(() =>
      hooks.deregister(),
    );
  assert.equal(usePreviewVisible(), true);
  const states = [];
  const remove = subscribe(() => states.push(usePreviewVisible()));
  function transition(state) {
    env.app.currentState = state;
    for (const notify of listeners) notify(state);
  }
  transition("background");
  env.focused = false;
  transition("active");
  env.focused = true;
  assert.equal(usePreviewVisible(), true);
  transition("inactive");
  transition("active");
  remove();
  assert.deepEqual(states, [false, false, false, true]);
  assert.equal(listeners.size, 0);
});
