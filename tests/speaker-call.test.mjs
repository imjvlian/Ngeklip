import assert from "node:assert/strict";
import test from "node:test";
import { initialStyle, demo, projectSchema } from "../src/clip.ts";
import { locateCallSpeaker, followFacecamTrim } from "../src/facecam.ts";
import { gamingSquad, speakerCall, canUseCall } from "../src/gaming-squad.ts";
import { projectPresets } from "../src/project-presets.ts";
import {
  applyEdit,
  projectSlots,
  restoreProjectEdit,
} from "../src/edit-template.ts";
const doc = projectSchema.parse({
  ...initialStyle,
  uri: demo,
  start: 1200,
  end: 41080,
  duration: 50000,
  caption: "Percakapan",
});
const edit = projectPresets.find((p) => p.id === "speaker-call").edit;
const scan = (...faces) => ({
  aspect: 16 / 9,
  samples: Array.from({ length: 5 }, () => ({ movement: 0, detail: 0, faces })),
});
const speaker = [0.52, 0.43, 0.22, 0.38],
  guest = [0.42, 0.92, 0.05, 0.09];
test("A large central speaker is accepted even without gameplay motion", () => {
  const sample = scan(speaker, guest);
  sample.samples[2].faces = [guest];
  sample.samples[4].faces = [[0.73, 0.4, 0.26, 0.4]];
  const area = locateCallSpeaker(sample);
  assert.ok(area && Math.abs((area.left + area.right) / 2 - 0.52) < 1e-6);
  assert.equal(locateCallSpeaker(scan(guest)), undefined);
  assert.equal(
    locateCallSpeaker(scan(speaker, [0.28, 0.44, 0.2, 0.35])),
    undefined,
  );
  assert.equal(
    locateCallSpeaker({ ...sample, samples: sample.samples.slice(0, 2) }),
    undefined,
  );
});
test("One tap converts linked gaming cameras to a single bottom strip with the same trim", () => {
  const old = gamingSquad(doc);
  const call = applyEdit(old, edit, locateCallSpeaker(scan(speaker)));
  assert.equal(old.pip.length, 2);
  assert.equal(call.pip.length, 1);
  assert.equal(call.caption, doc.caption);
  const row = call.pip[0];
  assert.equal(row.discord, true);
  assert.equal(row.uri, doc.uri);
  assert.equal(row.facecam.bottom, 1);
  const main = call.transform;
  assert.ok(Math.abs(main.y - main.scale / 2) < 1e-6);
  assert.ok(
    Math.abs(main.scale * main.frameCrop.bottom - (row.transform.y - 0.03)) <
      1e-6,
  );
  assert.ok(main.x < 0.5);
  assert.equal(followFacecamTrim(call, { start: 2000 }).pip[0].start, 2000);
  const other = { ...old, pip: [{ ...row, uri: "local:other.mp4" }] };
  assert.equal(canUseCall(other), false);
  assert.equal(speakerCall(other), other);
  assert.throws(() => applyEdit(other, edit), RangeError);
});
test("Conversation preset uses one full-length clip, centered when detection is uncertain", () => {
  assert.deepEqual(projectSlots(edit), {
    videos: 1,
    pip: 0,
    images: 0,
    tracks: 0,
  });
  const layout = restoreProjectEdit(edit, {
    videos: [{ uri: demo, duration: 41080 }],
    pip: [],
    images: [],
    tracks: [],
  });
  assert.equal(layout.end, 41080);
  assert.equal(layout.transform.x, 0.5);
  assert.equal(layout.pip[0].end, 41080);
});
