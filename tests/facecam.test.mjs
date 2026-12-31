import assert from "node:assert/strict";
import test from "node:test";
import { projectSchema, initialStyle } from "../src/clip.ts";
import { correctFacecam, locateFacecam, splitFacecam } from "../src/facecam.ts";
import { initialHistory, editorHistory } from "../src/history.ts";
import { pipAt, primaryToOutput } from "../src/video-layers.ts";
import { speechPlan } from "../src/transcript.ts";

const doc = projectSchema.parse({
  ...initialStyle,
  uri: "local:gamer.mp4",
  start: 2500,
  end: 8500,
  duration: 10000,
});

test("Primary trim follows the linked camera but respects independent timing edits", () => {
  const project = splitFacecam(doc, scan());
  const trim = (p) =>
    editorHistory(initialHistory(p), {
      type: "edit",
      patch: { start: 3000, end: 7100 },
    }).doc;
  const cropped = trim(project);
  assert.equal(pipAt(cropped.pip[0], 0), 3000);
  assert.equal(pipAt(cropped.pip[0], 4100), null);
  const detached = { ...project, pip: [{ ...project.pip[0], offset: 200 }] };
  assert.deepEqual(trim(detached).pip, detached.pip);
});
function scan(x = 0.12, y = 0.14) {
  return {
    duration: doc.duration,
    aspect: 16 / 9,
    samples: Array.from({ length: 5 }, (_, i) => ({
      movement: i ? 0.28 : 0,
      detail: 0.18,
      faces: [[x + 0.004 * i, y, 0.08, 0.14]],
    })),
  };
}

test("All four stable corner crops exclude the centre gameplay view", () => {
  for (const x of [0.12, 0.88])
    for (const y of [0.14, 0.86]) {
      const sample = scan(x, y);
      sample.samples[2].faces = [];
      const crop = locateFacecam(sample);
      assert.ok(
        crop &&
          crop.left < x &&
          x < crop.right &&
          crop.top < y &&
          y < crop.bottom,
      );
      const margin = (1 - 9 / 16 / sample.aspect) / 2;
      assert.ok(crop.right <= margin || crop.left >= 1 - margin);
      assert.ok(
        Math.abs(
          ((crop.right - crop.left) * sample.aspect) /
            (crop.bottom - crop.top) -
            4 / 3,
        ) < 1e-7,
      );
    }
});

test("No camera, transient, central, ambiguous, still and portrait footage keep ordinary import", () => {
  const sample = scan();
  for (const variant of [
    scan(0.5, 0.45),
    { ...sample, aspect: 9 / 16 },
    { ...sample, samples: sample.samples.map((s) => ({ ...s, faces: [] })) },
    {
      ...sample,
      samples: sample.samples.map((s, i) => (i < 2 ? s : { ...s, faces: [] })),
    },
    { ...sample, samples: sample.samples.map((s) => ({ ...s, movement: 0 })) },
    { ...sample, samples: sample.samples.map((s) => ({ ...s, detail: 0 })) },
    {
      ...sample,
      samples: sample.samples.map((s) => ({
        ...s,
        faces: [...s.faces, [0.85, 0.84, 0.09, 0.15]],
      })),
    },
    {
      ...sample,
      samples: sample.samples.map((s) => ({
        ...s,
        faces: [...s.faces, [0.5, 0.5, 0.32, 0.6]],
      })),
    },
  ])
    assert.equal(splitFacecam(doc, variant), doc);
});

test("The same source stays synchronized after reopening, with independent reversible framing", () => {
  const imported = splitFacecam(doc, scan());
  const reopened = projectSchema.parse(JSON.parse(JSON.stringify(imported)));
  const [p] = reopened.pip;
  assert.equal(p.uri, reopened.uri);
  assert.equal(p.offset, 0);
  assert.equal(speechPlan(reopened).timeline, speechPlan(doc).timeline);
  assert.equal(splitFacecam(reopened, scan()), reopened);
  for (const time of [2500, 3000, 8499])
    assert.equal(pipAt(p, primaryToOutput(reopened, time)), time);
  assert.equal(pipAt(p, 6000), null);
  const edit = editorHistory(initialHistory(reopened), {
    type: "edit",
    patch: {
      pip: [{ ...p, facecam: correctFacecam(p.facecam, 0.25, 0.12, 1.1) }],
    },
  });
  assert.notDeepEqual(edit.doc.pip[0].facecam, p.facecam);
  assert.equal(edit.doc.transform, undefined);
  const single = editorHistory(edit, { type: "edit", patch: { pip: [] } });
  assert.equal(single.doc.pip.length, 0);
  assert.deepEqual(editorHistory(single, { type: "undo" }).doc, edit.doc);
});

test("Crop corrections never escape source bounds or break project validation", () => {
  const imported = splitFacecam(doc, scan());
  const p = imported.pip[0];
  for (const factor of [1.1, 1 / 1.1]) {
    let facecam = p.facecam;
    for (let n = 0; n < 100; n++) {
      facecam = correctFacecam(facecam, n % 2 ? 1 : -1, -1, factor);
      projectSchema.parse({ ...imported, pip: [{ ...p, facecam }] });
    }
  }
});

test("Multi-source and retimed scenes are not duplicated as an unsynced PiP", () => {
  for (const patch of [
    { speed: 2 },
    { clips: [doc] },
    {
      segments: [
        { start: 2500, end: 4500 },
        { start: 6500, end: 8500 },
      ],
    },
  ]) {
    const scene = { ...doc, ...patch };
    assert.equal(splitFacecam(scene, scan()), scene);
  }
});
