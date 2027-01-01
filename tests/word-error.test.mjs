import test from "node:test";
import assert from "node:assert/strict";
import { scoreWords, summarize } from "../scripts/word-error.mjs";

test("Indonesian scoring ignores punctuation but preserves repetitions and affixes", () => {
  assert.equal(scoreWords("Teman-teman, ayo!", "teman teman ayo").errors, 0);
  assert.equal(scoreWords("teman-teman", "teman").deletions, 1);
  assert.equal(scoreWords("membeli dua", "beli 2").substitutions, 2);
});

test("word alignment handles missing audio, insertions and shifted phrases", () => {
  assert.equal(scoreWords("satu dua", "").deletions, 2);
  assert.deepEqual(scoreWords("ini hasil video saya", "nah ini hasil saya"), {
    count: 4,
    errors: 2,
    substitutions: 0,
    deletions: 1,
    insertions: 1,
  });
  assert.throws(() => scoreWords("...", "apa"));
});

test("corpus WER weights words equally and may exceed 100 percent", () => {
  const extra = scoreWords("ya", "ya ya ya");
  assert.equal(summarize([extra]).wer, 200);
  assert.equal(
    summarize([extra, scoreWords("di sini saja", "di sini saja")]).wer,
    50,
  );
  assert.throws(() => summarize([]));
});
