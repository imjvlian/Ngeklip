// Keep Indonesian affixes, repetitions and numbers. Ignore punctuation and case.
export function words(text) {
  return (
    text
      .normalize("NFC")
      .toLocaleLowerCase("id-ID")
      .match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu) ?? []
  );
}

// Levenshtein alignment for short utterances. Prefer substitution on ties.
export function scoreWords(reference, transcript) {
  const expected = words(reference);
  const actual = words(transcript);
  if (!expected.length) throw new Error("Empty reference");
  const empty = { errors: 0, substitutions: 0, deletions: 0, insertions: 0 };
  let row = actual.map((_, i) => ({
    ...empty,
    errors: i + 1,
    insertions: i + 1,
  }));
  row.unshift(empty);
  for (const [i, word] of expected.entries()) {
    const next = [{ ...empty, errors: i + 1, deletions: i + 1 }];
    for (const [j, heard] of actual.entries()) {
      if (word === heard) {
        next.push(row[j]);
        continue;
      }
      let best = row[j],
        kind = "substitutions";
      if (row[j + 1].errors < best.errors) {
        best = row[j + 1];
        kind = "deletions";
      }
      if (next[j].errors < best.errors) {
        best = next[j];
        kind = "insertions";
      }
      next.push({ ...best, errors: best.errors + 1, [kind]: best[kind] + 1 });
    }
    row = next;
  }
  return { ...row.at(-1), count: expected.length };
}

export function summarize(scores) {
  if (!scores.length) throw new Error("Empty sample set");
  const sum = (key) => scores.reduce((n, score) => n + score[key], 0);
  const count = sum("count");
  return {
    count,
    substitutions: sum("substitutions"),
    deletions: sum("deletions"),
    insertions: sum("insertions"),
    wer: (100 * sum("errors")) / count,
  };
}
