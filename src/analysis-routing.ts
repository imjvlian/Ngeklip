import { rankedModels, openCodeId, modelKey, type Model } from "./ai-models.ts";
import { momentDestination } from "./moments.ts";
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

export function analysisRunner(
  choice: ModelChoice,
  primary: Model,
  catalog: Model[],
  mode: FallbackMode = "family",
) {
  const { provider } = choice;
  const enabled = mode !== "off" && canFallback(choice);
  const options = alternatives(choice, catalog, mode);
  const queue = [primary, ...options.slice(0, 2)].filter(
    (m, i) => i !== 0 || !options.length || !modelHealth(provider, m).cooling,
  );
  let index = 0;
  return async (
    id: string,
    prompt: string,
    call: (spec: string) => Promise<Reply>,
    active: () => boolean,
    changed: (name: string) => void,
  ) => {
    while (true) {
      const model = queue[index];
      if (!active()) return { result: { status: "cancelled" } as Reply, model };
      if (model.id !== primary.id) changed(model.id);
      const next = { ...choice, model: model.id };
      const destination = momentDestination(next);
      if (!destination)
        return { result: { status: "missing" } as Reply, model };
      const result = await call(
        JSON.stringify({
          ...next,
          id,
          destination,
          prompt,
          allowFallbacks: enabled && provider === "openrouter",
        }),
      );
      if (!active()) return { result: { status: "cancelled" } as Reply, model };
      recordResult(provider, model, result);
      if (!temporary(result) || index + 1 >= queue.length)
        return { result, model };
      index++;
    }
  };
}
