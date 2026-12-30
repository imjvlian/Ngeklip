import test from "node:test";
import assert from "node:assert/strict";
import {
  availableChoice,
  forgetProvider,
  updateChoice,
  readModels,
} from "../src/model-preferences.ts";
const transcription = { provider: "groq", model: "whisper-large-v3-turbo" };
const analysis = {
  provider: "custom:https://models.example.org/v1",
  model: "family/chat:free",
};
test("models persist separately across sessions and can be reset by task or provider", () => {
  const first = updateChoice({}, "transcription", transcription);
  const both = updateChoice(first, "analysis", analysis);
  assert.deepEqual(first, { transcription });
  assert.deepEqual(readModels(JSON.stringify(both)), both);
  assert.deepEqual(updateChoice(both, "analysis"), first);
  assert.deepEqual(forgetProvider(both, analysis.provider), first);
  assert.deepEqual(
    forgetProvider({ analysis, transcription: analysis }, analysis.provider),
    {},
  );
  assert.deepEqual(both, { analysis, transcription });
});
test("invalid or sensitive settings cannot be persisted as a model choice", () => {
  for (const row of [
    { ...analysis, token: "dummy" },
    { ...analysis, model: "x/../y" },
    { ...analysis, model: "" },
    { ...analysis, model: "q?key=dummy" },
    { ...analysis, provider: "custom:https://example.com?token=1" },
    { ...analysis, provider: "unknown" },
  ]) {
    assert.throws(() => updateChoice({}, "analysis", row));
    assert.deepEqual(
      readModels(JSON.stringify({ analysis: row, transcription })),
      { transcription },
    );
  }
  for (const value of [null, "invalid", "null", "{}"])
    assert.deepEqual(readModels(value), {});
});
test("a model needs a matching provider and task in the current catalog", () => {
  const list = [{ id: analysis.model }];
  assert.equal(
    availableChoice(analysis, analysis.provider, list, () => true),
    true,
  );
  assert.equal(
    availableChoice(analysis, "groq", list, () => true),
    false,
  );
  assert.equal(
    availableChoice(analysis, analysis.provider, list, () => false),
    false,
  );
  assert.equal(
    availableChoice(analysis, analysis.provider, [], () => true),
    false,
  );
});
