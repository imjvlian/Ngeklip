import { describeModel, openCodeId, type Model } from "./ai-models.ts";
import {
  analysisRunner,
  badMomentReply,
  modelHealth,
  providerLabel,
} from "./analysis-routing.ts";
import type { ModelChoice } from "./model-preferences";
import { momentDestination } from "./moments.ts";

export type FreeRoute = { choice: ModelChoice; model: Model };
const pauses = new Map<string, number>();
const modelKey = (p: string, id: string) => p + "|" + id;
const priority = [
  "particle-ai/particle-1:free",
  "z-ai/glm-5.3:free",
  "prime-intellect/intellect-4:free",
  "recursive/flint-v1.1:free",
  "google/gemma-4-31b-it:free",
];
function score({ choice: c, model: m }: FreeRoute) {
  const index = priority.indexOf(m.id);
  return (
    (modelHealth(c.provider, m).verified ? 1000 : 0) +
    (m.methods?.includes("structured_outputs") ? 100 : 0) +
    (index < 0 ? 0 : 20 - index)
  );
}
function available({ choice: c, model: m }: FreeRoute) {
  return (
    !modelHealth(c.provider, m).cooling &&
    [c.provider, modelKey(c.provider, m.id)].every(
      (k) => (pauses.get(k) ?? 0) <= Date.now(),
    )
  );
}
export function freeRoutes(
  catalogs: { provider: string; models: Model[] }[],
  onInvalid?: (provider: string) => void,
) {
  const routes: FreeRoute[] = [];
  for (const { provider, models } of catalogs) {
    if (provider !== "openrouter" && provider !== openCodeId) continue;
    for (const model of models) {
      try {
        if (!model || typeof model.id !== "string" || !model.id) {
          onInvalid?.(provider);
          continue;
        }
        if (
          model.route ||
          model.source ||
          model.paidText ||
          model.unverified ||
          /nvidia|nemotron/i.test(model.id) ||
          model.id.startsWith("openrouter/") ||
          model.id.startsWith("~")
        )
          continue;
        const choice: ModelChoice = {
          provider,
          model: model.id,
          protocol: model.protocol,
          freeOnly: true,
        };
        const info = describeModel(provider, model, "analysis");
        if (
          info.supported &&
          info.price === "Gratis" &&
          momentDestination(choice) &&
          available({ choice, model })
        )
          routes.push({ choice, model });
      } catch {
        onInvalid?.(provider);
      }
    }
  }
  return routes.sort((a, b) => score(b) - score(a));
}

// Keep the winning model until a request fails. Never send the same batch to
// multiple providers concurrently. An account limit also pauses sibling models.
export function autoRunner(routes: FreeRoute[], previous?: ModelChoice) {
  const last = routes.find(
    (r) =>
      r.choice.provider === previous?.provider &&
      r.choice.model === previous.model,
  );
  let current = last ?? routes[0];
  return async (...args: Parameters<ReturnType<typeof analysisRunner>>) => {
    const tried = new Set<string>();
    for (;;) {
      const { choice, model } = current;
      const provider = choice.provider;
      tried.add(modelKey(provider, model.id));
      args[4](providerLabel(provider) + " · " + model.id);
      const reply = await analysisRunner(choice, model, [], "off")(...args);
      const r = reply.result;
      if (r.status === "ok" || !args[3]()) return reply;
      const limited = r.status === "limited";
      if (
        r.limitKind === "tooLarge" ||
        (!limited &&
          !badMomentReply(r.status) &&
          !["credit", "unavailable"].includes(r.status))
      )
        return reply;
      const account =
        r.status === "credit" ||
        (limited &&
          !["upstream", "shared", "capacity"].includes(r.limitKind ?? ""));
      pauses.set(
        account ? provider : modelKey(provider, model.id),
        Date.now() + 1000 * Math.max(30, r.retrySeconds ?? 0),
      );
      const next = routes.find(
        (r) =>
          available(r) && !tried.has(modelKey(r.choice.provider, r.model.id)),
      );
      if (!next || tried.size >= 3) return reply;
      current = next;
    }
  };
}
