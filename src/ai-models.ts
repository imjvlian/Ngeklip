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

function capability(provider: string, model: Model, task: Task): Capability {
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
    if (provider === openCodeId && id === "whisper-large-v3-turbo")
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
  if (
    /(^|[-_/])(whisper|transcribe|tts|audio|realtime|image|embedding[s]?|rerank|safeguard|guard|moderation|live|speech|imagen|veo)([-_/]|$)/.test(
      id,
    )
  )
    return unavailable(
      "Model khusus ini tidak digunakan untuk analisis momen.",
    );
  if (
    provider === nvidiaId &&
    [
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
    ].includes(id)
  )
    return available(
      "Model teks NVIDIA. Akses uji dan kuota bergantung pada akun. Katalog tidak menyatakan tarif nol.",
    );
  if (input.includes("text") && output.includes("text")) {
    if (
      provider === openCodeId &&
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
  publicCatalog: boolean;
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

export function rankedModels(provider: string, models: Model[], task: Task) {
  return models
    .map((model) => ({ model, ...describeModel(provider, model, task) }))
    .sort(
      (a, b) =>
        Number(b.supported) - Number(a.supported) ||
        Number(b.price === "Gratis") - Number(a.price === "Gratis") ||
        Number(b.recommended) - Number(a.recommended) ||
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
