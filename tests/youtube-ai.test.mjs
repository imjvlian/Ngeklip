import test from "node:test";
import assert from "node:assert/strict";
import { analyzeLink, importMoments } from "../src/youtube-ai.ts";
import { resolveYouTube } from "../src/vod.ts";
import { projectSchema } from "../src/clip.ts";

const plan = {
  ref: resolveYouTube("https://youtu.be/aqz-KE-bpKQ?t=3"),
  transcription: { provider: "groq", model: "whisper-large-v3-turbo" },
  analysis: { provider: "openrouter", model: "test/model" },
  target: 30,
  limit: 3,
};
const audio = "speech:yt-00000000-0000-0000-0000-000000000000.mp4";
const uri = audio.replace("speech:", "local:");
function setup() {
  const calls = [];
  const client = {
    statuses: async () => {
      calls.push("check");
      return { groq: "saved", openrouter: "saved" };
    },
    models: async (_, task) => ({
      status: "ok",
      models: [
        {
          id: plan[task].model,
          input: task === "analysis" ? ["text"] : ["audio"],
          output: ["text"],
        },
      ],
    }),
    transcribe: async (spec) => {
      assert.equal(JSON.parse(spec).uri, audio);
      calls.push("speech");
      return {
        status: "ok",
        timing: "segment",
        rows: [
          { start: 0, end: 900, text: "Pertama." },
          { start: 2000, end: 3900, text: "Senja indah." },
        ],
      };
    },
    analyzeMoments: async (spec) => {
      calls.push("moments");
      assert.doesNotMatch(spec, /aqz-KE|speech:yt/);
      return {
        status: "ok",
        rows: [1, 0].map((i) => ({
          first: i,
          last: i,
          score: 90 + i,
          hook: "Senja",
          reason: "Warna.",
        })),
      };
    },
  };
  const job = {
    id: "ytai-test",
    active: () => true,
    progress: () => {},
    audio: async () => {
      calls.push("audio");
      return { status: "ok", uri: audio, duration: 5000 };
    },
    removeAudio: (key) => calls.push(key),
  };
  return {
    calls,
    client,
    job,
    run: (ok = true) => analyzeLink(plan, ok, client, job),
  };
}
test("no consent or missing key stops before download", async () => {
  const { calls, client, run } = setup();
  await assert.rejects(run(false), /cancelled/);
  assert.deepEqual(calls, []);
  client.statuses = async () => ({ groq: "saved" });
  await assert.rejects(run(), /locked/);
  assert.deepEqual(calls, []);
});
test("cancellation and transcription failure both clear temporary audio", async () => {
  for (const cancelled of [true, false]) {
    const { client, job, calls, run } = setup();
    client.transcribe = async () => {
      job.active = () => !cancelled;
      return { status: "network" };
    };
    await assert.rejects(run(), cancelled ? /cancelled/ : /network/);
    assert.deepEqual(calls.slice(-2), ["audio", audio]);
  }
});
test("only requested moment becomes an editable project with relative cues", async () => {
  const { calls, run } = setup();
  const result = await run();
  assert.deepEqual(calls.slice(-4), ["audio", "speech", audio, "moments"]);
  let saved;
  await importMoments(result, [0], {
    get: async (m) => ({ status: "ok", uri, duration: m.end - m.start }),
    remove: assert.fail,
    stopped: () => false,
    save: async (sql, p) => {
      assert.match(sql, /INSERT INTO projects/);
      saved = p;
    },
  });
  assert.equal(saved.length, 3);
  const doc = projectSchema.parse(JSON.parse(saved[1]));
  assert.equal(doc.aiOrigin.start, 2000);
  assert.equal(doc.end, 1900);
  assert.deepEqual(doc.transcript.cues, [[0, 1900, "Senja indah."]]);
  assert.equal(doc.subtitles.cues[0][2], "Senja indah.");
  assert.deepEqual(doc.vod, plan.ref);
});
test("failed second download or database write leaves no partial files", async () => {
  const result = await setup().run();
  for (const fail of [true, false]) {
    const removed = [];
    const second = uri.replace("0000", "1111");
    await assert.rejects(
      importMoments(result, [0, 1], {
        get: async (m, i) =>
          i && fail
            ? { status: "network" }
            : {
                status: "ok",
                uri: i ? second : uri,
                duration: m.end - m.start,
              },
        remove: (u) => removed.push(u),
        stopped: () => false,
        save: async () => {
          throw Error("db");
        },
      }),
    );
    assert.deepEqual(removed, fail ? [uri] : [uri, second]);
  }
});
