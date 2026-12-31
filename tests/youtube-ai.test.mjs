import {
  parseWindow,
  sourceSignals,
  replayBars,
} from "../src/youtube-signals.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { PreviewFiles } from "../src/youtube-preview-files.ts";
import {
  FlowError,
  analyzeLink,
  importMoments,
  importYoutubeProjects,
  localHighlights,
  sampleEstimate,
} from "../src/youtube-ai.ts";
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
test("single request covers every caption and does not retry a limited model", async () => {
  const { client, job } = setup();
  const cues = Array.from({ length: 1800 }, (_, i) => [
    i * 3000,
    i * 3000 + 2999,
    "Cue-" + i + "!",
  ]);
  job.signals = async () => ({
    status: "ok",
    duration: 5400000,
    cues,
    heat: [],
  });
  let calls = 0;
  client.analyzeMoments = async (raw) => {
    calls++;
    const { prompt, allowFallbacks } = JSON.parse(raw);
    assert.equal(allowFallbacks, false);
    assert.deepEqual(
      [...prompt.matchAll(/Cue-(\d+)!/g)].map((m) => Number(m[1])),
      cues.map((_, i) => i),
    );
    return { status: "limited" };
  };
  const spec = { ...plan, singleRequest: true, limit: 0, audioFallback: false };
  await assert.rejects(analyzeLink(spec, true, client, job), /limited/);
  assert.equal(calls, 1);
  for (const cue of cues) cue[2] += "x".repeat(150);
  await assert.rejects(analyzeLink(spec, true, client, job), /singleTooLarge/);
  assert.equal(calls, 1);
});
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

test("duration, limit, stage progress and catalog fees follow the user selection", async () => {
  const { job, client } = setup();
  const stages = [];
  job.progress = (_, n) => stages.push(n);
  const models = client.models;
  client.models = async (...args) => {
    const data = await models(...args);
    if (args[1] === "analysis")
      Object.assign(data.models[0], {
        prompt: 0,
        completion: 0,
        request: 0.001,
      });
    return data;
  };
  const { items, estimate } = await analyzeLink(
    { ...plan, target: 60, limit: 1 },
    true,
    client,
    job,
  );
  assert.deepEqual(stages, [1, 2, 3, 4]);
  assert.equal(items.length, 1);
  assert.equal(estimate.analysis, 0.001);
  assert.equal(estimate.speech, (0.04 / 3600) * 10);
  const sample = sampleEstimate(plan.transcription, plan.analysis);
  assert.equal(sample.speech, (0.04 / 3600) * 60);
  assert.equal(sample.analysis, null);
});
test("resume requires consent and skips completed speech and text requests only for matching settings", async () => {
  const { client, job, run, calls } = setup();
  let saved;
  job.checkpoint = (point) => (saved = point);
  client.transcribe = async () => ({
    status: "ok",
    timing: "segment",
    rows: Array.from({ length: 4 }, (_, i) => ({
      start: i * 1000,
      end: i * 1000 + 950,
      text: "x".repeat(3200) + ".",
    })),
  });
  let requests = 0;
  client.analyzeMoments = async () =>
    ++requests === 2
      ? { status: "network" }
      : {
          status: "ok",
          rows: [{ first: 0, last: 0, score: 91, hook: "S", reason: "R" }],
        };
  await assert.rejects(run(), /network/);
  assert.equal(saved.completed, 1);
  const resume = saved;
  job.resume = resume;
  await assert.rejects(run(false), /cancelled/);
  const result = await run();
  assert.equal(requests, 3);
  assert.equal(result.items.length, 2);
  await analyzeLink({ ...plan, target: 15 }, true, client, job);
  assert.equal(requests, 5);
  assert.equal(calls.filter((c) => c === "audio").length, 1);
  await analyzeLink(
    { ...plan, ref: resolveYouTube("https://youtu.be/12345678901") },
    true,
    client,
    job,
  );
  assert.equal(calls.filter((c) => c === "audio").length, 2);
});
function filesFixture(afterMove = () => {}) {
  const disk = new Set();
  const file = (uri) => ({
    uri,
    name: uri.slice(6),
    get exists() {
      return disk.has(this.uri);
    },
    delete() {
      disk.delete(this.uri);
    },
    async move(target) {
      assert.ok(disk.delete(this.uri));
      this.uri = target.uri;
      disk.add(this.uri);
      afterMove();
    },
  });
  const cache = new PreviewFiles(
    file,
    (name) => file("cache:" + name),
    (uri) => disk.delete(uri),
  );
  const fetch = async () => {
    disk.add(uri);
    return { status: "ok", uri, duration: 1900 };
  };
  return { cache, fetch, disk };
}
test("preview reuses its download and relinquishes ownership on import", async () => {
  const result = await setup().run();
  const { cache, fetch, disk } = filesFixture();
  const path = await cache.prepare(result, 0, fetch, () => false);
  assert.match(path, /^cache:/);
  assert.equal(await cache.prepare(result, 0, assert.fail, () => false), path);
  assert.deepEqual(await cache.take(0, assert.fail), {
    status: "ok",
    uri,
    duration: 1900,
  });
  cache.clear();
  assert.deepEqual([...disk], [uri]);
});
test("cancelled or discarded previews clean up, evicted previews download again", async () => {
  const result = await setup().run();
  let stop = false;
  const { cache, fetch, disk } = filesFixture(() => (stop = true));
  await assert.rejects(
    cache.prepare(result, 0, fetch, () => stop),
    /cancelled/,
  );
  assert.equal(disk.size, 0);
  await cache.prepare(result, 0, fetch, () => false);
  cache.clear();
  assert.equal(disk.size, 0);
  await cache.prepare(result, 0, fetch, () => false);
  disk.clear();
  assert.equal((await cache.take(0, fetch)).uri, uri);
});

test("workspace price changes or a missing connection stop before fetching audio", async () => {
  for (const [patch, reason] of [
    [{ freeOnly: true }, /priceChanged/],
    [{ route: "custom/conn_a" }, /missing/],
  ]) {
    const { calls, client, job } = setup();
    await assert.rejects(
      analyzeLink(
        { ...plan, analysis: { ...plan.analysis, ...patch } },
        true,
        client,
        job,
      ),
      reason,
    );
    assert.ok(!calls.includes("audio"));
  }
});
test("402 distinguishes transcription from analysis", async () => {
  for (const [method, reason] of [
    ["transcribe", /speechCredit/],
    ["analyzeMoments", /analysisCredit/],
  ]) {
    const { client, run } = setup();
    client[method] = async () => ({ status: "credit" });
    await assert.rejects(run(), reason);
  }
});

test("a chat audio selection uses the reviewed endpoint and rejects a lost audio capability", async () => {
  const { job, client, calls } = setup();
  const selected = {
    ...plan,
    transcription: {
      model: "vendor/omni:free",
      provider: "openrouter",
      audioChat: true,
      freeOnly: true,
    },
  };
  const old = client.models;
  let input = ["text", "audio"];
  client.models = async (p, t) =>
    t === "analysis"
      ? old(p, t)
      : {
          status: "ok",
          models: [
            {
              id: selected.transcription.model,
              input,
              output: ["text"],
              prompt: 0,
              completion: 0,
              audioCharge: "zero",
            },
          ],
        };
  const send = client.transcribe;
  client.transcribe = async (raw) => {
    const spec = JSON.parse(raw);
    assert.equal(spec.destination, "https://openrouter.ai/api/v1/responses");
    assert.equal(spec.freeOnly, true);
    assert.equal(spec.audioChat, true);
    return send(raw);
  };
  await analyzeLink(selected, true, client, job);
  input = ["text"];
  await assert.rejects(
    analyzeLink(selected, true, client, job),
    /priceChanged|missing/,
  );
  assert.equal(calls.filter((x) => x === "audio").length, 1);
});

test("captions skip speech entirely, provide relative replay signals, and never become editor subtitles", async () => {
  const { client, calls, job } = setup();
  const range = parseWindow("01:00", "01:10");
  const selected = { ...plan, range, transcription: undefined, language: "id" };
  job.signals = async (language) => {
    assert.equal(language, "id");
    calls.push("signals");
    return {
      status: "ok",
      language: "id",
      duration: 72000,
      heat: [[60000, 62000, 0.85]],
      cues: [
        [0, 500, "Outside."],
        [60050, 61400, "Caption one."],
        [62200, 64000, "Caption two."],
        [70500, 72000, "Outside."],
      ],
    };
  };
  const analyze = client.analyzeMoments;
  client.analyzeMoments = async (spec) => {
    const { prompt } = JSON.parse(spec);
    assert.ok(!prompt.includes("Outside"));
    assert.match(prompt, /Caption one\.",85\]/);
    assert.match(prompt, /Caption two\.",null\]/);
    return analyze(spec);
  };
  await assert.rejects(analyzeLink(selected, false, client, job), /cancelled/);
  assert.deepEqual(calls, []);
  const result = await analyzeLink(selected, true, client, job);
  assert.deepEqual(calls, ["check", "signals", "moments"]);
  assert.equal(result.estimate.speech, 0);
  assert.equal(result.items[0].start, 62200);
  let saved;
  await importMoments(result, [0], {
    get: async (m) => ({ status: "ok", uri, duration: m.end - m.start }),
    remove: assert.fail,
    stopped: () => false,
    save: async (_, p) => {
      saved = JSON.parse(p[1]);
    },
  });
  assert.equal(saved.aiOrigin.start, 62200);
  assert.equal(saved.transcript, undefined);
  assert.equal(saved.subtitles, undefined);
  assert.ok(!JSON.stringify(saved).includes("Caption two"));
});
test("missing captions require audio consent and preserve absolute video times for fallback", async () => {
  const { client, calls, job } = setup();
  const range = parseWindow("01:02:00", "01:02:05");
  job.signals = async () => ({ status: "ok", duration: 4000000, heat: [] });
  const selected = { ...plan, range };
  await assert.rejects(analyzeLink(selected, true, client, job), /captions/);
  assert.ok(!calls.includes("audio"));
  const audioJob = job.audio;
  job.audio = async (r) => {
    assert.deepEqual(r, range);
    return audioJob();
  };
  const result = await analyzeLink(
    { ...selected, audioFallback: true },
    true,
    client,
    job,
  );
  assert.equal(result.items[0].start, range.startMs + 2000);
  assert.equal(result.transcript.cues[0][0], range.startMs);
  assert.equal(result.items[0].end, range.startMs + 3900);
  assert.equal(result.transcript.provider, "groq");
});
test("caption windows validate times, normalize rolling cues and skip missing replay values", () => {
  assert.equal(parseWindow("", ""), undefined);
  assert.throws(() => parseWindow("00:20", "00:10"));
  assert.deepEqual(parseWindow("00:00", "01:00:01"), {
    startMs: 0,
    endMs: 3601000,
  });
  const range = parseWindow("00:01", "00:05");
  assert.throws(() => sourceSignals({ status: "ok", duration: 2000 }, range));
  const result = sourceSignals(
    {
      status: "ok",
      duration: 6000,
      cues: [
        [500, 3000, "One"],
        [2200, 6100, "Two"],
      ],
      heat: [
        [0, 2000, 0.5],
        [0, 4000, 2],
      ],
    },
    range,
  );
  assert.deepEqual(result.cues, [
    [1000, 2200, "One"],
    [2200, 5000, "Two"],
  ]);
  const bars = replayBars(result.heat, 1000, 5000);
  assert.equal(bars[0], 0.5);
  assert.equal(bars.at(-1), undefined);
});
test("changing the caption range invalidates the analysis checkpoint", async () => {
  const { client, job } = setup();
  let probes = 0;
  job.signals = async () => {
    probes++;
    return {
      status: "ok",
      duration: 12000,
      cues: [
        [0, 1100, "A."],
        [2000, 3900, "B."],
        [5000, 6100, "C."],
        [7000, 8900, "D."],
      ],
    };
  };
  job.checkpoint = (point) => {
    job.resume = point;
  };
  const a = { ...plan, range: parseWindow("", "00:05") };
  await analyzeLink(a, true, client, job);
  const result = await analyzeLink(
    { ...a, range: parseWindow("00:05", "00:10") },
    true,
    client,
    job,
  );
  assert.equal(probes, 2);
  assert.equal(result.items[0].start, 7000);
});

test("a shared upstream 429 reports the failed batch, preserves progress and stops after one request", async () => {
  const { job, client, run } = setup();
  let requests = 0,
    saved;
  job.checkpoint = (p) => {
    saved = p;
  };
  client.analyzeMoments = async () => {
    requests++;
    return { status: "limited", limitKind: "shared", retrySeconds: 1 };
  };
  await assert.rejects(
    run(),
    (e) =>
      e.message === "limited" &&
      /Analisis momen 1\/1.*Kapasitas bersama.*1 detik/.test(e.description),
  );
  assert.equal(requests, 1);
  assert.equal(saved.completed, 0);
  assert.ok(saved.transcript.cues.length > 0);
});
test("a catalog 429 never starts audio or echoes provider content", async () => {
  const { client, run, calls } = setup();
  client.models = async () => ({
    status: "limited",
    limitKind: "private-text",
    models: [],
  });
  await assert.rejects(
    run(),
    (e) =>
      e.description.includes("Katalog model") &&
      !e.description.includes("private-text"),
  );
  assert.ok(!calls.includes("audio"));
});

test("free fallback retries only the failed portion and credits the actual model", async () => {
  const { client, job } = setup();
  const ids = ["prime-intellect/intellect-4:free", "google/gemma-3:free"];
  const analysis = { provider: "openrouter", model: ids[0], freeOnly: true };
  const original = client.models;
  client.models = async (p, t) =>
    t === "analysis"
      ? {
          status: "ok",
          models: ids.map((id) => ({
            id,
            input: ["text"],
            output: ["text"],
            prompt: 0,
            completion: 0,
          })),
        }
      : original(p, t);
  client.transcribe = async () => ({
    status: "ok",
    timing: "segment",
    rows: Array.from({ length: 4 }, (_, i) => ({
      start: i * 1000,
      end: i * 1000 + 950,
      text: "x".repeat(3200) + ".",
    })),
  });
  const sent = [];
  client.analyzeMoments = async (raw) => {
    sent.push(JSON.parse(raw));
    if (sent.length === 2) return { status: "limited", limitKind: "shared" };
    return {
      status: "ok",
      byok: sent.length === 3,
      rows: [{ first: 0, last: 0, score: 91, hook: "S", reason: "R" }],
    };
  };
  const { items } = await analyzeLink(
    { ...plan, analysis, fallback: "free" },
    true,
    client,
    job,
  );
  assert.deepEqual(
    sent.map((x) => x.model),
    [ids[0], ...ids],
  );
  assert.equal(sent[1].prompt, sent[2].prompt);
  assert.ok(sent.every((x) => x.freeOnly && x.allowFallbacks));
  assert.deepEqual(items.map((x) => x.analyzedBy).sort(), [...ids].sort());
  assert.equal(items.find((x) => x.byok).analyzedBy, ids[1]);
});

test("auto count keeps valid suggestions and changing topic invalidates the text checkpoint", async () => {
  const { client, job } = setup();
  const prompts = [];
  job.checkpoint = (point) => {
    job.resume = point;
  };
  client.analyzeMoments = async (raw) => {
    prompts.push(JSON.parse(raw).prompt);
    return {
      status: "ok",
      rows: [0, 1, 999].map((i) => ({
        first: i,
        last: i,
        score: 90,
        hook: "Judul",
        reason: "Alasan",
      })),
    };
  };
  const auto = { ...plan, target: 0, limit: 0, focus: "senja" };
  const { items } = await analyzeLink(auto, true, client, job);
  assert.equal(items.length, 2);
  job.resume = { ...job.resume, completed: 1, candidates: items };
  await analyzeLink({ ...auto, focus: "malam" }, true, client, job);
  assert.match(prompts[0], /senja/);
  assert.match(prompts[1], /malam/);
});

test("long videos use all caption windows, retaining timestamps and replay data beyond one hour", async () => {
  const { client, job, calls } = setup();
  const duration = 5377000;
  const cues = Array.from({ length: 1344 }, (_, i) => [
    4000 * i,
    4000 * i + 3900,
    "kalimat" + i + " " + "kata ".repeat(11),
  ]);
  job.signals = async () => ({
    status: "ok",
    duration,
    cues,
    heat: [[5000000, duration, 0.95]],
  });
  const sent = [];
  client.analyzeMoments = async (raw) => {
    const { prompt } = JSON.parse(raw);
    assert.ok(prompt.length <= 17600);
    sent.push(prompt);
    const rows = prompt
      .split("\n")
      .filter((x) => x.startsWith("["))
      .map((x) => JSON.parse(x));
    return {
      status: "ok",
      rows: [
        {
          first: rows.length - 1,
          last: rows.length - 1,
          score: 80,
          hook: "Cerita",
          reason: "Penutup",
        },
      ],
    };
  };
  const result = await analyzeLink(
    { ...plan, limit: 0, audioFallback: false },
    true,
    client,
    job,
  );
  assert.equal(result.transcript.duration, duration);
  assert.equal(result.items.at(-1).end, cues.at(-1)[1]);
  assert.deepEqual(
    sent.join("").match(/kalimat\d+/g),
    cues.map((x) => x[2].split(" ")[0]),
  );
  assert.match(sent.at(-1), /,95\]/);
  assert.ok(sent.length > 1);
  assert.ok(!calls.includes("audio"));
});
test("long explicit caption windows never start an oversized audio fallback", async () => {
  const { client, job, calls } = setup();
  job.signals = async () => ({ status: "ok", duration: 5400000, cues: [] });
  await assert.rejects(
    analyzeLink(
      { ...plan, range: { startMs: 0, endMs: 5390000 }, audioFallback: true },
      true,
      client,
      job,
    ),
    /audio/,
  );
  assert.ok(!calls.includes("audio"));
});

test("shortlist covers the full video, keeps completed results after switching models and retries only the failed batch", async () => {
  const { client, job } = setup();
  let signals = 0;
  const cues = Array.from({ length: 1800 }, (_, i) => [
    i * 3000,
    i * 3000 + 2999,
    "Peristiwa menarik ke " + i + "!",
  ]);
  job.signals = async () => {
    signals++;
    return {
      status: "ok",
      duration: 5400000,
      cues,
      heat: [[5360000, 5400000, 1]],
    };
  };
  job.checkpoint = (point) => (job.resume = point);
  const calls = [];
  const spec = {
    ...plan,
    shortlist: true,
    limit: 0,
    focus: "1799",
    audioFallback: false,
  };
  const original = client.models;
  client.models = async (...args) => {
    const r = await original(...args);
    r.models.push({ ...r.models[0], id: "test/next" });
    return r;
  };
  client.analyzeMoments = async (raw) => {
    const s = JSON.parse(raw);
    calls.push(s);
    if (calls.length === 2) return { status: "network" };
    return {
      status: "ok",
      rows: [
        { first: 0, last: 0, hook: "Acara", score: 92, reason: "Menarik" },
      ],
    };
  };
  await assert.rejects(analyzeLink(spec, true, client, job), /network/);
  assert.equal(job.resume.total, 3);
  assert.equal(job.resume.completed, 1);
  assert.equal(job.resume.candidates.length, 1);
  const resumedStages = [];
  job.progress = (_, step) => resumedStages.push(step);
  const result = await analyzeLink(
    { ...spec, analysis: { ...plan.analysis, model: "test/next" } },
    true,
    client,
    job,
  );
  assert.equal(signals, 1);
  assert.deepEqual([...new Set(resumedStages.filter((n) => n !== 1))], [4]);
  assert.equal(calls.length, 4);
  assert.equal(calls[1].prompt, calls[2].prompt);
  assert.notEqual(calls[0].prompt, calls[2].prompt);
  assert.ok(calls[3].prompt.includes("ke 1799!"));
  assert.equal(result.items.length, 3);
  assert.equal(result.items[0].analyzedBy, "test/model");
  assert.equal(result.items.at(-1).analyzedBy, "test/next");
});

test("an interrupted import keeps complete clips until the panel closes and skips them on retry", async () => {
  const result = await setup().run();
  const { cache, disk, fetch } = filesFixture();
  const calls = [];
  const second = uri.replace("00000000-", "11111111-");
  let retry = false;
  async function load(index) {
    calls.push(index);
    if (index === 0) return fetch();
    if (!retry) return { status: "network" };
    disk.add(second);
    return { status: "ok", uri: second, duration: 900 };
  }
  const stage = () =>
    cache.stage(
      result,
      [0, 1],
      load,
      () => false,
      () => {},
    );
  await assert.rejects(stage(), /Koneksi/);
  assert.equal(cache.ready(0), true);
  assert.equal(cache.ready(1), false);
  retry = true;
  await stage();
  assert.deepEqual(calls, [0, 1, 1]);
  assert.equal((await cache.take(0, assert.fail)).uri, uri);
  assert.equal((await cache.take(1, assert.fail)).uri, second);
  cache.clear();
  assert.deepEqual([...disk], [uri, second]);
});

test("Auto Free verifies prices, requests a schema, retries only a truncated part and preserves valid results", async () => {
  const { client, job } = setup();
  const cues = Array.from({ length: 900 }, (_, i) => [
    i * 3000,
    i * 3000 + 2900,
    "Baris " + i + "! " + "abc ".repeat(10),
  ]);
  job.signals = async () => ({
    status: "ok",
    duration: 2700000,
    cues,
    heat: [],
  });
  job.checkpoint = (q) => (job.resume = q);
  const free = {
    id: "particle-ai/particle-1:free",
    prompt: 0,
    completion: 0,
    input: ["text"],
    output: ["text"],
    methods: ["structured_outputs"],
  };
  client.models = async () => ({
    status: "ok",
    models: [{ ...free, id: "paid", completion: 0.01 }, free],
  });
  const calls = [];
  client.analyzeMoments = async (raw) => {
    const s = JSON.parse(raw);
    assert.equal(s.model, free.id);
    assert.equal(s.freeOnly, true);
    assert.equal(s.structured, true);
    calls.push(s.prompt);
    return calls.length === 2
      ? { status: "truncated" }
      : calls.length === 4
        ? { status: "network" }
        : {
            status: "ok",
            rows: [
              { first: 0, last: 1, score: 80, hook: "Top", reason: "Lucu" },
            ],
          };
  };
  const p = { ...plan, autoFree: ["openrouter"], audioFallback: false };
  await assert.rejects(analyzeLink(p, true, client, job), /network/);
  assert.equal(job.resume.completed, 2);
  assert.ok(calls[2].length < calls[1].length);
  assert.ok(localHighlights(job.resume).items.length);
  const result = await analyzeLink(p, true, client, job);
  assert.equal(calls[3], calls[4]);
  assert.deepEqual(
    calls
      .filter((_, i) => i !== 1 && i !== 3)
      .join("")
      .match(/Baris \d+!/g),
    cues.map((_, i) => "Baris " + i + "!"),
  );
  assert.ok(result.items.length);
  client.models = async () => ({
    status: "ok",
    models: [{ ...free, completion: 0.1 }],
  });
  await assert.rejects(analyzeLink(p, true, client, job), /noFree/);
});

test("Auto Free skips a rate-limited provider and retains the working provider", async () => {
  const { openCodeId } = await import("../src/ai-models.ts");
  const { freeRoutes, autoRunner } = await import("../src/auto-free.ts");
  const free = (id) => ({
    id,
    prompt: 0,
    completion: 0,
    input: ["text"],
    output: ["text"],
  });
  const routes = freeRoutes([
    {
      provider: "openrouter",
      models: [
        free("particle-ai/particle-1:free"),
        free("other:free"),
        free("openrouter/free"),
        free("nvidia/test:free"),
      ],
    },
    { provider: openCodeId, models: [free("big-pickle")] },
  ]);
  assert.equal(routes.length, 3);
  const run = autoRunner(routes);
  const calls = [];
  const invoke = () =>
    run(
      "id",
      "prompt",
      async (raw) => {
        const { provider } = JSON.parse(raw);
        calls.push(provider);
        return provider === "openrouter"
          ? { status: "limited", limitKind: "daily", retrySeconds: 60 }
          : { status: "ok" };
      },
      () => true,
      () => {},
    );
  await invoke();
  await invoke();
  assert.deepEqual(calls, ["openrouter", openCodeId, openCodeId]);
});

test("Auto Free isolates malformed catalog entries and uses a valid approved provider", async () => {
  const { openCodeId } = await import("../src/ai-models.ts");
  const { job, client } = setup();
  client.customStatus = async () => "saved";
  const good = {
    id: "big-pickle",
    prompt: 0,
    completion: 0,
    input: ["text"],
    output: ["text"],
  };
  client.models = async (p) => ({
    status: "ok",
    models:
      p !== openCodeId
        ? [null, { id: 4 }]
        : [{ ...good, methods: [null] }, good],
  });
  let signals = 0;
  job.signals = async () => {
    signals++;
    return { status: "ok", cues: [] };
  };
  await assert.rejects(
    analyzeLink(
      { ...plan, autoFree: ["openrouter", openCodeId], audioFallback: false },
      true,
      client,
      job,
    ),
    /captions/,
  );
  assert.equal(signals, 1);
});
test("Auto Free separates locked keys and rate-limited catalogs before reading captions", async () => {
  const { openCodeId } = await import("../src/ai-models.ts");
  const { job, client } = setup();
  client.customStatus = async () => "locked";
  client.models = async () => ({
    status: "limited",
    limitKind: "daily",
    retrySeconds: 60,
    models: [],
  });
  let signals = 0;
  job.signals = async () => {
    signals++;
    return { status: "failed" };
  };
  await assert.rejects(
    analyzeLink(
      { ...plan, autoFree: ["openrouter", openCodeId] },
      true,
      client,
      job,
    ),
    (err) => {
      assert.match(err.description, /OpenRouter.*Kuota harian habis.*1 menit/);
      assert.match(err.description, /OpenCode.*Kunci/);
      return true;
    },
  );
  assert.equal(signals, 0);
});
test("Auto Free never exposes rejected catalog requests or unknown provider statuses", async () => {
  const { openCodeId } = await import("../src/ai-models.ts");
  const { client, job } = setup();
  client.customStatus = async () => "saved";
  client.models = async (p) => {
    if (p === "openrouter") throw Error("private-body");
    return { status: "private-token", models: [] };
  };
  await assert.rejects(
    analyzeLink(
      { ...plan, autoFree: ["openrouter", openCodeId] },
      true,
      client,
      job,
    ),
    (err) => {
      assert.match(err.description, /OpenRouter/);
      assert.match(err.description, /OpenCode/);
      assert.doesNotMatch(err.description, /private/);
      return true;
    },
  );
});

test("caption Android JSON melewati transkripsi audio", async () => {
  const { calls, job, run } = setup();
  job.signals = async () =>
    JSON.stringify({
      status: "ok",
      duration: 5000,
      language: "id-orig",
      cues: [
        [0, 900, "Halo."],
        [2000, 3900, "Dunia."],
      ],
    });
  await run();
  assert.ok(calls.includes("moments"));
  assert.ok(!calls.includes("audio"));
});

test("kegagalan caption Android dibedakan tanpa membocorkan data", async () => {
  for (const [raw, code] of [
    ["{private", "yt-payload"],
    ['{"status":"rate"}', "yt-rate"],
    [null, "yt-bridge"],
  ]) {
    const { job, run, calls } = setup();
    job.signals = async () => {
      if (!raw) throw new Error("private");
      return raw;
    };
    await assert.rejects(
      run(),
      (e) => e instanceof FlowError && e.message === code,
    );
    assert.ok(!calls.includes("audio") && !calls.includes("moments"));
  }
});

test("YouTube keeps saved projects and retries only the remaining selection", async () => {
  const result = await setup().run();
  for (const failure of ["network", "database", "cancel"]) {
    const saved = [],
      removed = [],
      requested = [],
      titles = [];
    const second = uri.replace("0000", "1111");
    let retry = false;
    const ops = {
      stopped: () => !retry && failure === "cancel" && saved.length > 0,
      get: async (m, index) => {
        requested.push(index);
        if (!retry && failure === "network" && index === 0)
          return { status: "network" };
        return {
          status: "ok",
          uri: index === 1 ? uri : second,
          duration: m.end - m.start,
        };
      },
      remove: (file) => removed.push(file),
      save: async (_, params) => {
        if (!retry && failure === "database" && saved.length) throw Error("db");
        titles.push(params[0]);
      },
    };
    const run = () =>
      importYoutubeProjects(
        result,
        [1, 0].filter((i) => !saved.includes(i)),
        ops,
        (i) => saved.push(i),
      );
    await assert.rejects(run());
    assert.deepEqual(saved, [1]);
    assert.deepEqual(removed, failure === "database" ? [second] : []);
    retry = true;
    await run();
    assert.deepEqual(saved, [1, 0]);
    assert.deepEqual(titles, [result.items[1].hook, result.items[0].hook]);
    assert.equal(requested.filter((i) => i === 1).length, 1);
  }
});
