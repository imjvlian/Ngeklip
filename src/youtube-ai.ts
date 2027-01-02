import { autoRunner, freeRoutes } from "./auto-free.ts";
import { highlightWindows, shortlistBatches } from "./highlight-windows.ts";
import {
  analysisRunner,
  providerLabel,
  type FallbackMode,
} from "./analysis-routing.ts";
import { limitMessage, type LimitInfo } from "./ai-limit.ts";
import {
  estimateCost,
  describeModel,
  usesAudioChat,
  openCodeId,
  type Model,
  type Task,
} from "./ai-models.ts";
import { initialStyle, projectSchema, type ProjectDocument } from "./clip.ts";
import type { ModelChoice } from "./model-preferences";
import {
  momentCost,
  momentDestination,
  momentBatches,
  rankMoments,
  type Batch,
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
import {
  sourceSignals,
  replayLevel,
  type Signals,
  type Replay,
  type CaptionLanguage,
} from "./youtube-signals.ts";
import type { VODReference, ClipRange } from "./vod";
export type AnalysisPlan = {
  ref: VODReference;
  transcription?: ModelChoice;
  range?: ClipRange;
  language?: CaptionLanguage;
  audioFallback?: boolean;
  fallback?: FallbackMode;
  backup?: ModelChoice;
  analysis: ModelChoice;
  target: number;
  limit: number;
  focus?: string;
  shortlist?: boolean;
  singleRequest?: boolean;
  autoFree?: string[];
};
type Reply = LimitInfo & { rows?: unknown; timing?: "word" | "segment" };
type Client = {
  statuses: () => Promise<Record<string, string>>;
  customStatus: (id: string) => Promise<string>;
  models: (id: string, task: Task) => Promise<LimitInfo & { models: Model[] }>;
  transcribe: (spec: string) => Promise<Reply>;
  analyzeMoments: (spec: string) => Promise<Reply>;
};
export class FlowError extends Error {
  constructor(code: string) {
    super(code);
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export async function readYoutubeSignals(
  fetch: () => Promise<Signals | string>,
): Promise<Signals> {
  let raw: Signals | string;
  try {
    raw = await fetch();
  } catch {
    throw new FlowError("yt-bridge");
  }
  try {
    const data = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (
      typeof data?.status === "string" &&
      (data.cues === undefined || Array.isArray(data.cues)) &&
      (data.heat === undefined || Array.isArray(data.heat))
    )
      return data;
  } catch {
    // Never surface raw caption data in error messages.
  }
  throw new FlowError("yt-payload");
}
export class LimitError extends FlowError {
  readonly description: string;
  readonly retrySeconds: number;
  constructor(reply: LimitInfo, stage: string) {
    super("limited");
    this.description = limitMessage(reply, stage);
    this.retrySeconds = reply.retrySeconds ?? 0;
  }
}
// Project only fixed messages into the UI. Never include a provider response or token.
export class CatalogError extends FlowError {
  readonly description: string;
  readonly retrySeconds: number;
  constructor(description: string, retrySeconds: number) {
    super("catalog");
    this.description = description;
    this.retrySeconds = retrySeconds;
  }
}
const catalogIssues: Record<string, string> = {
  empty:
    "Kunci belum tersedia di HP ini. Muat ulang kunci di Profil → Kelola akun.",
  locked:
    "Kunci tidak bisa dibuka. Periksa verifikasi di Profil → Kelola akun.",
  invalid:
    "Kunci atau permintaan katalog ditolak. Gunakan Uji koneksi di Pengaturan.",
  denied: "Izin membaca katalog ditolak.",
  network: "Koneksi ke katalog terputus.",
  timeout: "Waktu tunggu katalog habis.",
  unavailable: "Katalog sedang tidak tersedia.",
  update: "Perbarui Ngeklip untuk membaca katalog.",
  credit: "Penyedia meminta kredit.",
  noFree: "Belum ada model gratis yang siap dipakai.",
  response: "Format katalog tidak dapat dibaca.",
  failed: "Katalog gagal dimuat. Coba Uji koneksi di Pengaturan.",
};
async function checkFreeCatalogs(
  providers: string[],
  client: Client,
  active: () => boolean,
) {
  const results = await Promise.all(
    [...new Set(providers)]
      .filter((p) => p === "openrouter" || p === openCodeId)
      .map(async (provider) => {
        let issue: LimitInfo = { status: "failed" };
        let models: Model[] = [];
        try {
          const saved =
            provider === "openrouter"
              ? (await client.statuses())[provider]
              : await client.customStatus(provider);
          if (saved !== "saved")
            issue = { status: saved === "empty" ? "empty" : "locked" };
          else if (active()) {
            const reply = await client.models(provider, "analysis");
            if (reply.status !== "ok") issue = reply;
            else if (!Array.isArray(reply.models))
              issue = { status: "response" };
            else {
              models = reply.models;
              issue = { status: "noFree" };
            }
          }
        } catch {
          issue = { status: "failed" };
        }
        return { provider, models, issue };
      }),
  );
  if (!active()) throw new FlowError("cancelled");
  const routes = freeRoutes(results, (provider) => {
    const r = results.find((entry) => entry.provider === provider);
    if (r) r.issue = { status: "response" };
  });
  if (routes.length) return routes;
  if (!results.length || results.every((r) => r.issue.status === "noFree"))
    throw new FlowError("noFree");
  const details = results.map(({ provider, issue }) => {
    const label = providerLabel(provider);
    if (issue.status === "limited") return limitMessage(issue, label);
    return (
      label +
      " · " +
      (Object.hasOwn(catalogIssues, issue.status)
        ? catalogIssues[issue.status]
        : catalogIssues.failed)
    );
  });
  const waits = results.map(({ issue }) =>
    issue.status === "limited" ? (issue.retrySeconds ?? 0) : 0,
  );
  throw new CatalogError(details.join("\n"), Math.min(...waits));
}
export type Estimate = { speech: number | null; analysis: number | null };
export function sampleEstimate(
  transcription: ModelChoice | undefined,
  analysis: ModelChoice,
): Estimate {
  return {
    speech: transcription
      ? estimateCost(
          transcription.provider,
          { id: transcription.model },
          "transcription",
          60,
          0,
          0,
        )
      : 0,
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
  heat?: Replay[];
  completed: number;
  total?: number;
  lastSuccess?: ModelChoice;
  candidates: Moment[];
  splitBatches?: Batch[];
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
    signals?: (language: CaptionLanguage) => Promise<Signals | string>;
    audio: (range?: ClipRange) => Promise<Result>;
    removeAudio: (uri: string) => void;
  },
) {
  const check = () => {
    if (!authorized || !job.active()) throw new FlowError("cancelled");
  };
  check();
  const { transcription, analysis } = plan;
  const textUrl = momentDestination(analysis);
  const range = plan.range,
    offset = range?.startMs ?? 0;
  if (
    range &&
    (!Number.isSafeInteger(offset) ||
      !Number.isSafeInteger(range.endMs) ||
      offset < 0 ||
      range.endMs <= offset ||
      range.endMs > 604800000)
  )
    throw new FlowError("range");
  if (!textUrl) throw new FlowError("missing");
  let catalog: Model[] = [];
  async function verify(task: Task) {
    check();
    const choice = plan[task];
    if (!choice) throw new FlowError("missing");
    const { provider, model } = choice;
    const status = provider.startsWith("custom:")
      ? await client.customStatus(provider)
      : (await client.statuses())[provider];
    check();
    if (status !== "saved") throw new FlowError("locked");
    const result = await client.models(provider, task);
    check();
    if (result.status === "limited")
      throw new LimitError(result, "Katalog model");
    if (result.status !== "ok") throw new FlowError(result.status);
    const entry = result.models.find(
      (m) => m.id === model && m.route === choice.route,
    );
    if (
      entry &&
      choice.freeOnly &&
      describeModel(provider, entry, task).price !== "Gratis"
    )
      throw new FlowError("priceChanged");
    if (
      !entry ||
      entry.protocol !== choice.protocol ||
      (task === "transcription" &&
        usesAudioChat(provider, entry) !== !!choice.audioChat) ||
      !describeModel(provider, entry, task).supported
    )
      throw new FlowError("missing");
    if (task === "analysis") catalog = result.models;
    return entry;
  }
  job.progress("Memeriksa model…", 1);
  const previous = job.resume;
  const reuse =
    previous &&
    previous.plan.ref.canonicalUrl === plan.ref.canonicalUrl &&
    previous.plan.range?.startMs === range?.startMs &&
    previous.plan.range?.endMs === range?.endMs &&
    previous.plan.language === plan.language &&
    (previous.transcript.provider === "youtube" ||
      (plan.audioFallback !== false &&
        previous.plan.transcription?.provider === transcription?.provider &&
        previous.plan.transcription?.route === transcription?.route &&
        previous.plan.transcription?.model === transcription?.model &&
        previous.plan.transcription?.audioChat === transcription?.audioChat &&
        previous.plan.transcription?.protocol === transcription?.protocol))
      ? previous
      : undefined;
  const routes = plan.autoFree?.length
    ? await checkFreeCatalogs(plan.autoFree, client, job.active)
    : [];
  check();
  const model = routes[0]?.model ?? (await verify("analysis"));
  let heat: Replay[] = reuse?.heat ?? [];
  async function obtainTranscript() {
    check();
    if (job.signals) {
      job.progress("Memeriksa caption dan Most Replayed…", 2);
      const fetch = job.signals;
      const data = await readYoutubeSignals(() =>
        fetch(plan.language ?? "auto"),
      ).catch((error) => {
        check();
        throw error;
      });
      check();
      if (data.status === "ok") {
        let source;
        try {
          source = sourceSignals(data, range);
        } catch {
          throw new FlowError("range");
        }
        heat = source.heat;
        if (source.cues.length) {
          if (
            source.cues.length > 40000 ||
            JSON.stringify(source.cues).length > 550000
          )
            throw new FlowError("large");
          job.progress("Menyiapkan caption YouTube…", 3);
          return {
            transcript: transcriptSchema.parse({
              provider: "youtube",
              model: "caption-" + source.language,
              timeline: plan.ref.canonicalUrl,
              duration: source.duration,
              timing: "segment",
              cues: source.cues,
            }),
            speechFee: 0,
          };
        }
      } else if (
        plan.audioFallback !== true ||
        !["format", "failed", "network", "timeout"].includes(data.status)
      )
        throw new FlowError("yt-" + data.status);
      if (!plan.audioFallback) throw new FlowError("captions");
    }
    if (!transcription || plan.audioFallback === false)
      throw new FlowError("captions");
    if (range && range.endMs - offset > 3600000) throw new FlowError("audio");
    const speech = await verify("transcription");
    const speechUrl = speechDestination(transcription);
    check();
    job.progress("Mengambil audio YouTube…", 2);
    const file = await job.audio(range);
    if (
      file.status !== "ok" ||
      !file.uri ||
      !/^speech:yt-[a-f0-9-]{36}\.mp4$/.test(file.uri)
    )
      throw new FlowError("yt-" + file.status);
    const cues: Cue[] = [];
    const original = file.duration ?? 0;
    const duration = range
      ? Math.min(original, range.endMs - offset)
      : original;
    let speechFee: number | null = null;
    const kinds = new Set<Reply["timing"]>();
    try {
      check();
      if (
        (range && Math.abs(original - (range.endMs - offset)) > 250) ||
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
            structured: speech.methods?.includes("structured_outputs") === true,
            id: job.id,
            destination: speechUrl,
            timing,
            uri: file.uri,
            start: p.start,
            end: p.end,
          }),
        );
        check();
        if (result.status === "limited")
          throw new LimitError(
            result,
            "Transkripsi audio " + (i + 1) + "/" + parts.length,
          );
        if (result.status === "credit") throw new FlowError("speechCredit");
        if (result.status === "silent") continue;
        if (result.status !== "ok") throw new FlowError(result.status);
        const batch = timedCues(
          { ...p, offset: p.offset + offset },
          result.rows,
        );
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
      duration: duration + offset,
      cues,
      timing: kinds.size > 1 ? "mixed" : [...kinds][0],
    });
    return { transcript, speechFee };
  }
  const { transcript, speechFee } = reuse ?? (await obtainTranscript());
  check();
  const { duration, cues } = transcript;
  let batches: Batch[] =
    plan.shortlist && !plan.singleRequest
      ? shortlistBatches(cues, plan.target, plan.limit, heat, plan.focus)
      : momentBatches(
          phrases(cues),
          plan.target,
          plan.limit,
          heat,
          plan.focus,
          transcript.provider === "youtube" &&
            (range?.endMs ?? duration) - offset > 1200000,
          plan.singleRequest,
        );
  if (plan.singleRequest && batches[0]?.prompt.length > 240000) {
    job.checkpoint?.({
      plan,
      transcript,
      speechFee,
      heat,
      completed: 0,
      candidates: [],
    });
    throw new FlowError("singleTooLarge");
  }
  const estimate: Estimate = {
    speech: speechFee,
    analysis: routes.length ? 0 : momentCost(analysis.provider, model, batches),
  };
  const same =
    reuse &&
    reuse.plan.target === plan.target &&
    reuse.plan.limit === plan.limit &&
    reuse.plan.focus === plan.focus &&
    !!reuse.plan.singleRequest === !!plan.singleRequest &&
    !!reuse.plan.shortlist === !!plan.shortlist;
  const sameModel =
    same &&
    reuse.plan.analysis.provider === analysis.provider &&
    reuse.plan.analysis.route === analysis.route &&
    reuse.plan.analysis.protocol === analysis.protocol &&
    reuse.plan.analysis.model === analysis.model;
  if (same && reuse.splitBatches) batches = reuse.splitBatches;
  let splitBatches = same ? reuse.splitBatches : undefined;
  const candidates: Moment[] = same ? [...reuse.candidates] : [];
  let lastSuccess = sameModel ? reuse.lastSuccess : undefined;
  const execute =
    routes.length && !plan.singleRequest
      ? autoRunner(routes, lastSuccess)
      : analysisRunner(
          routes[0]?.choice ?? analysis,
          model,
          catalog,
          plan.singleRequest ? "off" : plan.fallback,
          !plan.singleRequest && plan.backup
            ? { choice: plan.backup, load: (p, t) => client.models(p, t) }
            : undefined,
          lastSuccess,
        );
  const start = same ? reuse.completed : 0;
  for (let i = start; i < batches.length; i++) {
    const batch = batches[i];
    job.checkpoint?.({
      plan,
      transcript,
      speechFee,
      heat,
      completed: i,
      splitBatches,
      total: batches.length,
      lastSuccess,
      candidates: [...candidates],
    });
    check();
    job.progress(
      "Analisis momen " +
        (i + 1) +
        "/" +
        batches.length +
        " · " +
        (lastSuccess?.model ?? analysis.model),
      4,
    );
    const {
      result,
      model: used,
      provider: via,
      items: decoded = [],
    } = await execute(
      job.id,
      batch.prompt,
      (spec) => client.analyzeMoments(spec),
      job.active,
      (name) =>
        job.progress(
          (routes.length ? "Auto Free · " : "Cadangan · ") +
            name +
            " · " +
            (i + 1) +
            "/" +
            batches.length,
          4,
        ),
      { batch, duration },
    );
    check();
    if (
      (result.status === "truncated" || result.limitKind === "tooLarge") &&
      routes.length &&
      !plan.singleRequest &&
      !batch.independent &&
      batch.rows.length >= 4 &&
      batch.prompt.length > 4000
    ) {
      const mid = Math.floor(batch.rows.length / 2);
      const parts = [batch.rows.slice(0, mid), batch.rows.slice(mid)].flatMap(
        (rows) =>
          momentBatches(
            rows,
            plan.target,
            Math.min(plan.limit || 2, 2),
            heat,
            plan.focus,
            false,
            true,
          ),
      );
      batches = [...batches.slice(0, i), ...parts, ...batches.slice(i + 1)];
      splitBatches = batches;
      i--;
      continue;
    }
    if (result.status === "limited")
      throw new LimitError(
        result,
        "Analisis momen " + (i + 1) + "/" + batches.length,
      );
    if (result.status === "credit") throw new FlowError("analysisCredit");
    if (result.status !== "ok") throw new FlowError(result.status);
    lastSuccess = {
      provider: via,
      model: used.id,
      route: used.route,
      protocol: used.protocol,
    };
    candidates.push(
      ...decoded.map((m) => ({
        ...m,
        analyzedBy: used.id,
        analyzedVia: via,
        byok: result.byok,
      })),
    );
  }
  const items = rankMoments(
    candidates.filter((m) => m.end - m.start <= 300000),
    plan.limit || 50,
  );
  if (!items.length) {
    job.checkpoint?.({
      plan,
      transcript,
      speechFee,
      heat,
      completed: 0,
      total: batches.length,
      candidates: [],
    });
    throw new FlowError("empty");
  }
  return { plan, transcript, items, estimate, heat };
}
export type LinkResult = Awaited<ReturnType<typeof analyzeLink>>;
export function localHighlights(point: ResumePoint): LinkResult {
  const { plan, transcript, heat = [], speechFee } = point;
  const windows = highlightWindows(
    transcript.cues,
    plan.target,
    heat,
    plan.focus ?? "",
  );
  const local = windows.map(([start, end, text]) => ({
    start,
    end,
    hook: text.slice(0, 85),
    reason:
      "Pilihan lokal dari caption dan data putar ulang. Belum dinilai AI.",
    score: Math.round((replayLevel(heat, start, end) ?? 0) * 100),
    analyzedVia: "Lokal",
    analyzedBy: "Sorotan",
  }));
  return {
    plan,
    transcript,
    heat,
    estimate: { speech: speechFee, analysis: 0 },
    items: rankMoments([...point.candidates, ...local], plan.limit || 13),
  };
}
// A recovered caption-based import only needs the selected moments.
export type ImportResult = Pick<LinkResult, "plan" | "items"> & {
  transcript: Transcript | null;
};
// Commit each project before starting the next download.
export async function importYoutubeProjects(
  result: ImportResult,
  indices: number[],
  ops: Parameters<typeof importMoments>[2],
  committed: (index: number) => void,
) {
  if (
    !indices.length ||
    new Set(indices).size !== indices.length ||
    indices.some((index) => !result.items[index])
  )
    throw new FlowError("empty");
  for (const index of indices) {
    if (ops.stopped()) throw new FlowError("cancelled");
    await importMoments(result, [index], {
      ...ops,
      get: (moment) => ops.get(moment, index),
    });
    committed(index);
  }
}

export async function importMoments(
  result: ImportResult,
  indices: number[],
  ops: {
    get: (moment: Moment, index: number) => Promise<Result>;
    prepare?: (doc: ProjectDocument) => Promise<ProjectDocument>;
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
      const prepared = ops.prepare ? await ops.prepare(doc) : doc;
      const clip = captionedProject(prepared, transcript, m, plan.analysis);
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
  original: Transcript | null,
  m: Moment,
  model: ModelChoice,
) {
  const aiOrigin = {
    provider: m.analyzedVia ?? model.provider,
    model: m.analyzedBy ?? model.model,
    ...m,
  };
  // YouTube captions are an analysis aid only. Auto Caption consumes app-generated speech.
  if (!original || original.provider === "youtube")
    return projectSchema.parse({ ...doc, aiOrigin });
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
    aiOrigin,
  });
}
