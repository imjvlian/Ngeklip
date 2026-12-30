import {
  estimateCost,
  describeModel,
  usesAudioChat,
  type Model,
  type Task,
} from "./ai-models.ts";
import { initialStyle, projectSchema, type ProjectDocument } from "./clip.ts";
import type { ModelChoice } from "./model-preferences";
import {
  momentCost,
  momentDestination,
  momentBatches,
  decodeMoments,
  rankMoments,
  type Moment,
} from "./moments.ts";
import {
  speechEstimate,
  speechPlan,
  timedCues,
  transcriptSchema,
  phrases,
  speechDestination,
  nimAudio,
  type Cue,
  type Transcript,
} from "./transcript.ts";
import { buildSubtitles } from "./subtitles.ts";
import { downloadClips, type Result } from "./youtube-clips.ts";
import type { VODReference } from "./vod";
export type AnalysisPlan = {
  ref: VODReference;
  transcription: ModelChoice;
  analysis: ModelChoice;
  target: number;
  limit: number;
};
type Reply = { status: string; rows?: unknown; timing?: "word" | "segment" };
type Client = {
  statuses: () => Promise<Record<string, string>>;
  customStatus: (id: string) => Promise<string>;
  models: (
    id: string,
    task: Task,
  ) => Promise<{ status: string; models: Model[] }>;
  transcribe: (spec: string) => Promise<Reply>;
  analyzeMoments: (spec: string) => Promise<Reply>;
};
export class FlowError extends Error {}
export type Estimate = { speech: number | null; analysis: number | null };
export function sampleEstimate(
  transcription: ModelChoice,
  analysis: ModelChoice,
): Estimate {
  return {
    speech: estimateCost(
      transcription.provider,
      { id: transcription.model },
      "transcription",
      60,
      0,
      0,
    ),
    analysis: estimateCost(
      analysis.provider,
      { id: analysis.model },
      "analysis",
      0,
      1000,
      2048,
    ),
  };
}
// Kept only by the open panel. Never persist the full transcript or audio.
export type ResumePoint = {
  plan: AnalysisPlan;
  transcript: Transcript;
  speechFee: number | null;
  completed: number;
  candidates: Moment[];
};
export async function analyzeLink(
  plan: AnalysisPlan,
  authorized: boolean,
  client: Client,
  job: {
    id: string;
    active: () => boolean;
    progress: (message: string, step: number) => void;
    resume?: ResumePoint;
    checkpoint?: (point: ResumePoint) => void;
    audio: () => Promise<Result>;
    removeAudio: (uri: string) => void;
  },
) {
  const check = () => {
    if (!authorized || !job.active()) throw new FlowError("cancelled");
  };
  check();
  const { transcription, analysis } = plan;
  const speechUrl = speechDestination(transcription),
    textUrl = momentDestination(analysis);
  if (!textUrl) throw new FlowError("missing");
  async function verify(task: Task) {
    check();
    const { provider, model } = plan[task];
    const status = provider.startsWith("custom:")
      ? await client.customStatus(provider)
      : (await client.statuses())[provider];
    check();
    if (status !== "saved") throw new FlowError("locked");
    const result = await client.models(provider, task);
    check();
    if (result.status !== "ok") throw new FlowError(result.status);
    const entry = result.models.find(
      (m) => m.id === model && m.route === plan[task].route,
    );
    if (
      entry &&
      plan[task].freeOnly &&
      describeModel(provider, entry, task).price !== "Gratis"
    )
      throw new FlowError("priceChanged");
    if (
      !entry ||
      entry.protocol !== plan[task].protocol ||
      (task === "transcription" &&
        usesAudioChat(provider, entry) !== !!plan[task].audioChat) ||
      !describeModel(provider, entry, task).supported
    )
      throw new FlowError("missing");
    return entry;
  }
  job.progress("Memeriksa model…", 1);
  const previous = job.resume;
  const reuse =
    previous &&
    previous.plan.ref.canonicalUrl === plan.ref.canonicalUrl &&
    previous.plan.transcription.provider === transcription.provider &&
    previous.plan.transcription.route === transcription.route &&
    previous.plan.transcription.audioChat === transcription.audioChat &&
    previous.plan.transcription.protocol === transcription.protocol &&
    previous.plan.transcription.model === transcription.model
      ? previous
      : undefined;
  const speech = reuse ? undefined : await verify("transcription");
  const model = await verify("analysis");
  async function transcribe(speech: Model) {
    check();
    job.progress("Mengambil audio YouTube…", 2);
    const file = await job.audio();
    if (
      file.status !== "ok" ||
      !file.uri ||
      !/^speech:yt-[a-f0-9-]{36}\.mp4$/.test(file.uri)
    )
      throw new FlowError("yt-" + file.status);
    const cues: Cue[] = [];
    const duration = file.duration ?? 0;
    let speechFee: number | null = null;
    const kinds = new Set<Reply["timing"]>();
    try {
      check();
      if (
        !Number.isSafeInteger(duration) ||
        duration <= 0 ||
        duration > 3600000
      )
        throw new FlowError("audio");
      const { parts } = speechPlan(
        {
          ...initialStyle,
          uri: file.uri,
          start: 0,
          end: duration,
          duration,
        },
        transcription.audioChat,
      );
      speechFee = speechEstimate(transcription.provider, speech, parts);
      const timing =
        speech.methods?.includes("segment") && !speech.methods.includes("word")
          ? "segment"
          : "word";
      let size = 0;
      for (const [i, p] of parts.entries()) {
        check();
        job.progress("Transkripsi audio " + (i + 1) + "/" + parts.length, 3);
        const result = await client.transcribe(
          JSON.stringify({
            ...transcription,
            nimAudio: nimAudio(transcription, speech),
            id: job.id,
            destination: speechUrl,
            timing,
            uri: file.uri,
            start: p.start,
            end: p.end,
          }),
        );
        check();
        if (result.status === "credit") throw new FlowError("speechCredit");
        if (result.status === "silent") continue;
        if (result.status !== "ok") throw new FlowError(result.status);
        const batch = timedCues(p, result.rows);
        size += JSON.stringify(batch).length;
        if (size > 550000 || batch.length + cues.length > 40000)
          throw new FlowError("large");
        if (batch.length) kinds.add(result.timing);
        cues.push(...batch);
      }
    } finally {
      job.removeAudio(file.uri);
    }
    if (!cues.length) throw new FlowError("silent");
    const transcript = transcriptSchema.parse({
      provider: transcription.provider,
      model: transcription.model,
      timeline: plan.ref.canonicalUrl,
      duration,
      cues,
      timing: kinds.size > 1 ? "mixed" : [...kinds][0],
    });
    return { transcript, speechFee };
  }
  const { transcript, speechFee } = reuse ?? (await transcribe(speech!));
  check();
  const { duration, cues } = transcript;
  const batches = momentBatches(phrases(cues), plan.target, plan.limit);
  const estimate: Estimate = {
    speech: speechFee,
    analysis: momentCost(analysis.provider, model, batches),
  };
  const same =
    reuse &&
    reuse.plan.target === plan.target &&
    reuse.plan.limit === plan.limit &&
    reuse.plan.analysis.provider === analysis.provider &&
    reuse.plan.analysis.route === analysis.route &&
    reuse.plan.analysis.protocol === analysis.protocol &&
    reuse.plan.analysis.model === analysis.model;
  const candidates: Moment[] = same ? [...reuse.candidates] : [];
  const start = same ? reuse.completed : 0;
  for (let i = start; i < batches.length; i++) {
    const batch = batches[i];
    job.checkpoint?.({
      plan,
      transcript,
      speechFee,
      completed: i,
      candidates: [...candidates],
    });
    check();
    job.progress("Analisis momen " + (i + 1) + "/" + batches.length, 4);
    const result = await client.analyzeMoments(
      JSON.stringify({
        ...analysis,
        id: job.id,
        destination: textUrl,
        prompt: batch.prompt,
      }),
    );
    check();
    if (result.status === "credit") throw new FlowError("analysisCredit");
    if (result.status !== "ok") throw new FlowError(result.status);
    candidates.push(...decodeMoments(batch, result.rows, duration));
  }
  const items = rankMoments(
    candidates.filter((m) => m.end - m.start <= 300000),
    plan.limit,
  );
  if (!items.length) {
    job.checkpoint?.({
      plan,
      transcript,
      speechFee,
      completed: 0,
      candidates: [],
    });
    throw new FlowError("empty");
  }
  return { plan, transcript, items, estimate };
}
export type LinkResult = Awaited<ReturnType<typeof analyzeLink>>;
export async function importMoments(
  result: LinkResult,
  indices: number[],
  ops: {
    get: (moment: Moment, index: number) => Promise<Result>;
    remove: (uri: string) => void;
    stopped: () => boolean;
    save: (sql: string, params: (number | string)[]) => Promise<void>;
  },
) {
  const { plan, transcript, items } = result;
  if (
    !indices.length ||
    new Set(indices).size !== indices.length ||
    indices.some((i) => !items[i])
  )
    throw new FlowError("empty");
  const params: (string | number)[] = [];
  const files: string[] = [];
  const now = Date.now();
  try {
    for (const [index, i] of indices.entries()) {
      const m = items[i];
      const doc = await downloadClips(
        { ref: plan.ref, ranges: [{ startMs: m.start, endMs: m.end }] },
        m.hook,
        () => ops.get(m, index),
        ops.remove,
        ops.stopped,
      );
      files.push(doc.uri);
      const clip = captionedProject(doc, transcript, m, plan.analysis);
      params.push(m.hook, JSON.stringify({ ...clip, outputMs: clip.end }), now);
    }
    if (ops.stopped()) throw new FlowError("cancelled");
    await ops.save(
      "INSERT INTO projects(title,document,updated_at) VALUES " +
        indices.map(() => "(?,?,?)").join(","),
      params,
    );
  } catch (e) {
    for (const uri of files) ops.remove(uri);
    throw e;
  }
}
function captionedProject(
  doc: ProjectDocument,
  original: Transcript,
  m: Moment,
  model: ModelChoice,
) {
  const { duration, timeline } = speechPlan(doc);
  const cues = original.cues.flatMap(([a, b, text]) => {
    const start = Math.max(0, a - m.start),
      end = Math.min(duration, b - m.start);
    return end > start ? [[start, end, text] as Cue] : [];
  });
  const transcript = transcriptSchema.parse({
    ...original,
    duration,
    timeline,
    cues,
  });
  return projectSchema.parse({
    ...doc,
    transcript,
    subtitles: buildSubtitles(transcript),
    aiOrigin: { provider: model.provider, model: model.model, ...m },
  });
}
