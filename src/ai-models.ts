export const openCodeId = "custom:https://opencode.ai/inference/openai/v1";
export const nvidiaId = "custom:https://integrate.api.nvidia.com/v1";
export type Task = "transcription" | "analysis";

// A catalog rate is USD per single unit, never per million or per minute.
export type Model = {
  id: string;
  name?: string;
  input?: string[];
  output?: string[];
  methods?: string[];
  route?: string;
  source?: string;
  protocol?: "responses" | "messages" | "generate-content";
  unsupportedApi?: boolean;
  unverified?: boolean;
  paidText?: boolean;
  request?: number;
  prompt?: number;
  completion?: number;
  audioSecond?: number;
};

type Description = {
  supported: boolean;
  recommended: boolean;
  price: "Gratis" | "Berbayar" | "Belum diketahui";
  detail: string;
};
type Capability = Pick<Description, "supported" | "recommended" | "detail">;

const unavailable = (detail: string): Capability => ({
  supported: false,
  recommended: false,
  detail,
});
const available = (detail: string, recommended = false): Capability => ({
  supported: true,
  recommended,
  detail,
});

export const isFusion = (provider: string, id: string) =>
  provider === "openrouter" &&
  /^openrouter\/fusion(-[a-z0-9-]+)?(:[a-z0-9-]+)?$/.test(id);

function capability(provider: string, model: Model, task: Task): Capability {
  if (model.unsupportedApi)
    return unavailable("Jenis API model ini tidak sesuai tugas.");
  const id = model.id.toLowerCase().replace(/^models\//, "");
  const input = model.input?.map((s) => s.toLowerCase()) ?? [];
  const output = model.output?.map((s) => s.toLowerCase()) ?? [];
  const methods = model.methods?.map((s) => s.toLowerCase()) ?? [];
  const custom = provider.startsWith("custom:https://");
  const whisper = /^(whisper-large-v3(-turbo)?|whisper-1)$/.test(id);

  if (task === "transcription") {
    if (
      (input.length && !input.includes("audio")) ||
      (output.length &&
        !output.some((o) => o === "text" || o === "transcription"))
    )
      return unavailable(
        "Format masukan atau keluaran tidak cocok untuk transkripsi.",
      );
    if (
      provider === openCodeId &&
      !model.route &&
      id === "whisper-large-v3-turbo"
    )
      return available(
        "Whisper dengan penanda waktu. Memerlukan saldo OpenCode Console.",
        true,
      );
    if (provider === "groq" && /^whisper-large-v3(-turbo)?$/.test(id))
      return available(
        "Waktu per kata dan segmen. Minimum tagihan 10 detik per permintaan.",
        id.endsWith("-turbo"),
      );
    if (provider === "openai" && id === "whisper-1")
      return available(
        "Waktu per kata dan segmen. Model lama yang akan dihentikan.",
      );
    if (provider === "openai" && id === "gpt-4o-transcribe-diarize")
      return available(
        "Waktu per segmen dengan pembicara. Model lama yang akan dihentikan.",
      );
    if (provider === "gemini" && id === "gemini-transcribe-1")
      return available(
        "Waktu per kata. Biaya bergantung pada jumlah token audio dan teks.",
      );
    const word = methods.includes("word");
    const segment = methods.includes("segment");
    if (word || segment || methods.includes("timestamp_granularities")) {
      if (word && segment) return available("Waktu per kata dan segmen.");
      if (word || segment)
        return available(word ? "Waktu per kata." : "Waktu per segmen.");
      return available(
        "Mendukung penanda waktu. Ketelitian tergantung penyedia.",
      );
    }
    if (
      (provider === openCodeId || provider === "openrouter") &&
      methods.includes("transcriptions")
    )
      return available(
        "Waktu bergantung pada respons model. Tanpa penanda waktu, transkrip tidak dapat digunakan.",
      );
    if (custom && whisper)
      return available(
        "Model Whisper terdeteksi dari ID. Periksa dukungan waktu di penyedia.",
      );
    return unavailable("Dukungan waktu transkrip belum terkonfirmasi.");
  }

  if (
    (input.length && !input.includes("text")) ||
    (output.length && !output.includes("text"))
  )
    return unavailable("Analisis memerlukan masukan dan keluaran teks.");
  if (
    provider === "gemini" &&
    methods.length &&
    !methods.includes("generatecontent")
  )
    return unavailable("Model ini tidak menyediakan pembuatan teks.");
  if (provider === "openrouter" && id === "openrouter/bodybuilder")
    return unavailable("Perlu konfigurasi beberapa model secara manual.");
  if (isFusion(provider, id))
    return available(
      "Fusion menggabungkan jawaban beberapa model. Biaya dapat mencakup beberapa panggilan.",
    );
  if (provider === "openrouter" && id.startsWith("openrouter/"))
    return available(
      id === "openrouter/free"
        ? "Memilih model gratis secara otomatis."
        : "Router memilih model secara otomatis. Tarif bergantung pada rute.",
    );
  if (
    /(^|[-_/])(whisper|transcribe|embed(dings?)?|rerank(er)?|moderation)([-_/]|$)/.test(
      id,
    )
  )
    return unavailable(
      "Model khusus ini tidak digunakan untuk analisis momen.",
    );
  if (input.includes("text") && output.includes("text")) {
    if (
      provider === openCodeId &&
      !model.route &&
      model.prompt === 0 &&
      model.completion === 0 &&
      (model.request ?? 0) === 0
    ) {
      const preferred = ["deepseek-v4.1-flash-free", "hy4-flash-free"].includes(
        id,
      );
      return available(
        preferred
          ? "Chat untuk analisis transkrip. Penawaran gratis OpenCode dapat berakhir."
          : "Chat gratis sementara. Periksa kebijakan penggunaan data model sebelum mengirim transkrip.",
        preferred,
      );
    }
    const structured = methods.includes("structured_outputs");
    return available(
      structured
        ? "Katalog mencantumkan keluaran terstruktur untuk daftar momen."
        : "Menerima dan menghasilkan teks.",
      provider === "openrouter" &&
        structured &&
        model.prompt === 0 &&
        model.completion === 0 &&
        (model.request ?? 0) === 0,
    );
  }
  if (
    /(^|[-_/])(tts|audio|realtime|image|safeguard|guard|live|speech|imagen|veo|asr|diffusion|ocr|dall-e|sora)([-_/]|$)/.test(
      id,
    )
  )
    return unavailable("Kemampuan analisis teks belum terkonfirmasi.");
  if (
    custom &&
    provider !== openCodeId &&
    (model.unverified || provider === nvidiaId)
  )
    return available(
      "Katalog hanya memberi ID. Dukungan chat belum diverifikasi.",
    );
  if (
    provider === "gemini" &&
    methods.includes("generatecontent") &&
    /^gemini-/.test(id)
  )
    return available("Mendukung pembuatan teks Gemini.");
  if (
    (custom || provider === "groq" || provider === "openai") &&
    /(^|\/)(gpt-[345]|gpt-oss-|o[134](-|$)|chatgpt-|llama-?\d|qwen\d|deepseek-|mistral-|mixtral-|gemma-?\d)/.test(
      id,
    )
  )
    return available(
      custom
        ? "Kecocokan teks diperkirakan dari ID. Periksa dukungan chat di penyedia."
        : "Model bahasa untuk analisis transkrip.",
    );
  return unavailable("Kemampuan analisis teks belum terkonfirmasi.");
}

const validRate = (value: number | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

// Fallbacks only for exact first-party model IDs, never for resellers.
// https://console.groq.com/docs/models
// https://console.groq.com/docs/speech-to-text
// https://platform.openai.com/docs/models/whisper-1
function rates(
  provider: string,
  model: Model,
  task: Task,
): [number, number] | null {
  if (model.route?.startsWith("go/")) return null;
  if (isFusion(provider, model.id) && !model.id.endsWith(":free")) return null;
  if (model.request !== undefined && !validRate(model.request)) return null;
  if (task === "transcription") {
    if (model.audioSecond !== undefined)
      return validRate(model.audioSecond) ? [model.audioSecond, 0] : null;
    if (provider === "groq") {
      if (model.id === "whisper-large-v3-turbo") return [0.04 / 3600, 0];
      if (model.id === "whisper-large-v3") return [0.111 / 3600, 0];
    }
    if (provider === "openai" && model.id === "whisper-1")
      return [0.006 / 60, 0];
    return null;
  }
  if (model.prompt !== undefined || model.completion !== undefined)
    return validRate(model.prompt) && validRate(model.completion)
      ? [model.prompt, model.completion]
      : null;
  if (provider === "groq") {
    if (model.id === "openai/gpt-oss-120b") return [0.33 / 1e6, 0.71 / 1e6];
    if (model.id === "openai/gpt-oss-20b") return [0.17 / 1e6, 0.36 / 1e6];
  }
  return null;
}

export type CatalogProvider = {
  id: string;
  name: string;
  host: string;
  connected: boolean;
  workspaceCatalog: boolean;
};
export type ModelFilter = "free" | "paid" | "unknown" | "fit" | "all";
export function firstFilter(id: string): ModelFilter {
  return id === "openrouter" || id === openCodeId ? "free" : "fit";
}
export function preferredProvider(
  providers: CatalogProvider[],
  task: Task,
  selected?: string,
) {
  return (
    providers.find((p) => p.id === selected && p.connected) ??
    providers.find((p) => p.connected && firstFilter(p.id) === "free") ??
    providers.find((p) => p.connected) ??
    providers.find(
      (p) => p.id === (task === "transcription" ? "groq" : "openrouter"),
    ) ??
    providers[0]
  );
}
export function matchesFilter(row: Description, filter: ModelFilter) {
  if (filter === "all") return true;
  return (
    row.supported &&
    (filter === "fit" ||
      row.price ===
        (
          {
            free: "Gratis",
            paid: "Berbayar",
            unknown: "Belum diketahui",
          } as const
        )[filter])
  );
}

export function modelKey(model: { id: string; route?: string }) {
  return (model.route ?? "") + "|" + model.id;
}
export function workspaceBase(provider: string, route?: string) {
  if (
    !route ||
    provider !== openCodeId ||
    !/^(custom\/conn_[A-Za-z0-9_-]{1,120}|go\/(openai\/v1|google\/v1beta|anthropic\/v1|v1))$/.test(
      route,
    )
  )
    return "";
  return "https://opencode.ai/inference/" + route;
}
export function searchModels(
  rows: ReturnType<typeof rankedModels>,
  query: string,
  filter: ModelFilter | "router",
) {
  const terms = query
    .trim()
    .toLowerCase()
    .replace(/fussion/g, "fusion")
    .split(/\s+/);
  return rows.filter((row) => {
    if (query.trim()) {
      const label = (
        (row.model.source ?? "") +
        " " +
        row.model.id +
        " " +
        (row.model.name ?? "")
      ).toLowerCase();
      return row.supported && terms.every((word) => label.includes(word));
    }
    return filter === "router"
      ? row.supported && row.model.id.startsWith("openrouter/")
      : matchesFilter(row, filter);
  });
}

export function rankedModels(provider: string, models: Model[], task: Task) {
  return models
    .map((model) => ({ model, ...describeModel(provider, model, task) }))
    .sort(
      (a, b) =>
        Number(b.supported) - Number(a.supported) ||
        Number(b.price === "Gratis") - Number(a.price === "Gratis") ||
        Number(b.recommended) - Number(a.recommended) ||
        Number(isFusion(provider, b.model.id)) -
          Number(isFusion(provider, a.model.id)) ||
        a.model.id.localeCompare(b.model.id),
    );
}

export function describeModel(
  provider: string,
  model: Model,
  task: Task,
): Description {
  const match = capability(provider, model, task);
  const cost = match.supported ? rates(provider, model, task) : null;
  return {
    ...match,
    price:
      match.supported &&
      task === "analysis" &&
      provider === openCodeId &&
      !model.route?.startsWith("go/") &&
      model.paidText
        ? "Berbayar"
        : !cost
          ? "Belum diketahui"
          : cost.some((r) => r > 0) || (model.request ?? 0) > 0
            ? "Berbayar"
            : "Gratis",
  };
}

// A single request at list rates. Account credits, taxes and routing fees vary.
export function estimateCost(
  provider: string,
  model: Model,
  task: Task,
  seconds: number,
  inputTokens: number,
  outputTokens: number,
): number | null {
  if (!capability(provider, model, task).supported) return null;
  const rate = rates(provider, model, task);
  if (!rate) return null;
  let total: number;
  if (task === "transcription") {
    if (!Number.isFinite(seconds) || seconds <= 0) return null;
    total = rate[0] * (provider === "groq" ? Math.max(10, seconds) : seconds);
  } else {
    if (
      !Number.isSafeInteger(inputTokens) ||
      inputTokens < 0 ||
      !Number.isSafeInteger(outputTokens) ||
      outputTokens < 0
    )
      return null;
    total = rate[0] * inputTokens + rate[1] * outputTokens;
  }
  total += model.request ?? 0;
  return Number.isFinite(total) ? total : null;
}
