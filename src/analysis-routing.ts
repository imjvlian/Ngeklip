import {
  rankedModels,
  nvidiaId,
  openCodeId,
  modelKey,
  type Model,
} from "./ai-models.ts";
import {
  decodeMoments,
  type Moment,
  type Batch,
  momentDestination,
} from "./moments.ts";
import type { ModelChoice } from "./model-preferences";
import type { LimitInfo } from "./ai-limit";

export type FallbackMode = "off" | "family" | "free";
type Reply = LimitInfo & { rows?: unknown; byok?: boolean };
type Health = { until: number; success: number; byok?: boolean };
// Only this app session. Never store prompts, response bodies or credentials.
const health = new Map<string, Health>();
function key(provider: string, m: Model) {
  return provider + "|" + modelKey(m);
}
export function modelHealth(provider: string, m: Model) {
  const state = health.get(key(provider, m));
  return {
    cooling: !!state && state.until > Date.now(),
    verified: !!state && state.success > Date.now() - 900000,
    byok: state?.byok,
  };
}
export function badMomentReply(status: string) {
  return ["response", "momentJson", "momentFields", "momentIds"].includes(
    status,
  );
}
function temporary(r: Reply) {
  return (
    r.status === "unavailable" ||
    (r.status === "limited" &&
      ["shared", "upstream", "capacity"].includes(r.limitKind ?? ""))
  );
}
export function recordResult(provider: string, m: Model, r: Reply) {
  const id = key(provider, m);
  if (r.status === "ok")
    health.set(id, {
      until: 0,
      success: Date.now(),
      byok: provider === "openrouter" ? r.byok : undefined,
    });
  else if (temporary(r))
    health.set(id, {
      until: Date.now() + Math.max(15, r.retrySeconds ?? 0) * 1000,
      success: 0,
    });
  if (health.size > 100) health.delete(health.keys().next().value!);
}
export function family(id: string) {
  const name = id.toLowerCase().split("/").at(-1) ?? "";
  return /^(claude|gemini|gemma|llama|deepseek|qwen|gpt-oss|gpt|nemotron|intellect|mistral|mixtral|glm|flint|kimi|grok|minimax|command|phi|hy)(?=[-_.:\d]|$)/.exec(
    name,
  )?.[1];
}
export function canFallback(choice: ModelChoice) {
  return (
    !!choice.freeOnly &&
    (choice.provider === "openrouter" || choice.provider === openCodeId)
  );
}
export function alternatives(
  choice: ModelChoice,
  models: Model[],
  mode: FallbackMode,
) {
  if (!canFallback(choice) || mode === "off") return [];
  const group = family(choice.model);
  const same = (id: string) => !!group && family(id) === group;
  const provider = choice.provider;
  return rankedModels(provider, models, "analysis")
    .filter(
      ({ model: m, supported, price }) =>
        m.id !== choice.model &&
        m.route === choice.route &&
        m.protocol === choice.protocol &&
        supported &&
        price === "Gratis" &&
        !m.unverified &&
        !m.id.startsWith("openrouter/") &&
        (mode === "free" || same(m.id)) &&
        !modelHealth(provider, m).cooling,
    )
    .sort(
      (a, b) =>
        Number(same(b.model.id)) - Number(same(a.model.id)) ||
        Number(modelHealth(provider, b.model).verified) -
          Number(modelHealth(provider, a.model).verified),
    )
    .map((r) => r.model);
}

export function providerLabel(id: string) {
  return id === openCodeId
    ? "OpenCode"
    : id === nvidiaId
      ? "NVIDIA NIM"
      : id === "openrouter"
        ? "OpenRouter"
        : id.replace(/^custom:/, "");
}
export function freeBackup(
  provider: string,
  models: Model[],
  selected?: ModelChoice,
) {
  const row = rankedModels(provider, models, "analysis").find(
    ({ model: m, price, supported }) =>
      supported &&
      price === "Gratis" &&
      !m.unverified &&
      !m.paidText &&
      !m.route &&
      !m.id.startsWith("openrouter/") &&
      (!selected ||
        (selected.model === m.id && selected.protocol === m.protocol)) &&
      !modelHealth(provider, m).cooling &&
      momentDestination({ provider, model: m.id, protocol: m.protocol }),
  );
  if (!row) return;
  return {
    provider,
    model: row.model.id,
    protocol: row.model.protocol,
    freeOnly: true as const,
  };
}
type Backup = {
  choice: ModelChoice;
  load: (
    provider: string,
    task: "analysis",
  ) => Promise<{ status: string; models: Model[] }>;
};
export function analysisRunner(
  choice: ModelChoice,
  primary: Model,
  catalog: Model[],
  mode: FallbackMode = "family",
  backup?: Backup,
  previous?: ModelChoice,
) {
  const { provider } = choice;
  const enabled = mode !== "off" && canFallback(choice);
  const options = alternatives(choice, catalog, mode);
  const external =
    enabled &&
    mode === "free" &&
    backup?.choice.freeOnly &&
    !backup.choice.route &&
    backup.choice.provider !== provider
      ? backup
      : undefined;
  const matches = (c: ModelChoice) =>
    previous?.provider === c.provider &&
    previous?.route === c.route &&
    previous?.protocol === c.protocol &&
    previous?.model === c.model;
  const recent = options.findIndex((m) => matches({ ...choice, model: m.id }));
  if (recent > 0) options.unshift(...options.splice(recent, 1));
  const resumeExternal = !!external && matches(external.choice);
  const queue = [primary, ...options.slice(0, 2)].map((model) => ({
    model,
    choice: { ...choice, model: model.id },
  }));
  let index =
    resumeExternal ||
    recent >= 0 ||
    (!matches(choice) &&
      modelHealth(provider, primary).cooling &&
      (options.length || external))
      ? 1
      : 0;
  let pending = recent >= 0 ? undefined : external;
  let successful: ModelChoice | undefined = previous;
  async function prepareBackup() {
    if (!pending) return;
    const { choice: other, load } = pending;
    pending = undefined;
    try {
      const data = await load(other.provider, "analysis");
      const valid =
        data.status === "ok" && freeBackup(other.provider, data.models, other);
      if (valid) {
        const entry = data.models.find(
          (m) =>
            m.id === valid.model && !m.route && m.protocol === valid.protocol,
        )!;
        queue.splice(1, 0, { choice: valid, model: entry });
        queue.splice(3);
      }
    } catch {
      /* Offline catalogs never receive the transcript. */
    }
  }
  return async (
    id: string,
    prompt: string,
    call: (spec: string) => Promise<Reply>,
    active: () => boolean,
    changed: (name: string) => void,
    context?: { batch: Batch; duration: number },
  ) => {
    if (index === 1 && pending && !active())
      return {
        result: { status: "cancelled" } as Reply,
        items: [] as Moment[],
        model: primary,
        provider,
      };
    if (index === 1 && pending) {
      await prepareBackup();
      if (!queue[index]) index = 0;
    }
    while (true) {
      const { model, choice: next } = queue[index];
      const via = next.provider;
      if (!active())
        return {
          result: { status: "cancelled" } as Reply,
          items: [] as Moment[],
          model,
          provider: via,
        };
      if (model.id !== primary.id || via !== provider)
        changed(providerLabel(via) + " · " + model.id);
      const destination = momentDestination(next);
      if (!destination)
        return {
          result: { status: "missing" } as Reply,
          items: [] as Moment[],
          model,
          provider: via,
        };
      let result = await call(
        JSON.stringify({
          ...next,
          id,
          destination,
          prompt,
          structured:
            via === "openrouter" &&
            !!model.methods?.includes("structured_outputs"),
          allowFallbacks: enabled && via === "openrouter",
        }),
      );
      if (!active())
        return {
          result: { status: "cancelled" } as Reply,
          items: [] as Moment[],
          model,
          provider: via,
        };
      let items: Moment[] = [];
      if (context && result.status === "ok") {
        try {
          items = decodeMoments(context.batch, result.rows, context.duration);
        } catch {
          result = { status: "momentIds" };
        }
      }
      recordResult(via, model, result);
      const done = { result, model, provider: via, items };
      if (result.status === "ok") successful = next;
      if (
        badMomentReply(result.status) &&
        successful?.provider === via &&
        successful?.model === model.id
      )
        return done;
      if (!temporary(result) && !badMomentReply(result.status)) return done;
      if (index === 0 && pending) {
        await prepareBackup();
        if (!active()) return { ...done, result: { status: "cancelled" } };
      }
      if (index + 1 >= queue.length) return done;
      index++;
    }
  };
}
