import { z } from "zod";
import type { Model, Task } from "./ai-models";
import { customProvider } from "./custom-ai.ts";

export const modelPreferenceKey = "ai-model-preferences-v1";
const selection = z.strictObject({
  provider: z.string().refine((id) => {
    if (["openrouter", "groq", "openai", "gemini"].includes(id)) return true;
    if (!id.startsWith("custom:")) return false;
    const result = customProvider.safeParse({
      name: "Custom",
      base: id.slice(7),
    });
    return result.success && result.data.base === id.slice(7);
  }),
  route: z
    .string()
    .regex(
      /^(custom\/conn_[A-Za-z0-9_-]{1,120}|go\/(openai\/v1|google\/v1beta|anthropic\/v1|v1))$/,
    )
    .optional(),
  audioChat: z.literal(true).optional(),
  freeOnly: z.literal(true).optional(),
  protocol: z.enum(["responses", "messages", "generate-content"]).optional(),
  model: z
    .string()
    .regex(/^[A-Za-z0-9~][A-Za-z0-9._:/@+~-]{0,191}$/)
    .refine((id) =>
      id
        .split("/")
        .every((part) => part !== "" && part !== "." && part !== ".."),
    ),
});
export type ModelChoice = z.infer<typeof selection>;
export type ModelPreferences = Partial<Record<Task, ModelChoice>>;
export function readModels(raw: string | null): ModelPreferences {
  if (!raw) return {};
  try {
    const stored = JSON.parse(raw);
    const result: ModelPreferences = {};
    for (const task of ["transcription", "analysis"] as const) {
      const row = selection.safeParse(stored?.[task]);
      if (row.success) result[task] = row.data;
    }
    return result;
  } catch {
    return {};
  }
}
export function updateChoice(
  current: ModelPreferences,
  task: Task,
  choice?: ModelChoice,
) {
  const next = { ...current };
  if (choice) next[task] = selection.parse(choice);
  else delete next[task];
  return next;
}
export function forgetProvider(
  current: ModelPreferences,
  id: string,
): ModelPreferences {
  const next = { ...current };
  for (const task of ["transcription", "analysis"] as const)
    if (next[task]?.provider === id) delete next[task];
  return next;
}
export function availableChoice(
  choice: ModelChoice,
  provider: string,
  models: readonly Model[],
  supports: (model: Model) => boolean,
) {
  return (
    choice.provider === provider &&
    models.some(
      (item) =>
        item.id === choice.model &&
        item.route === choice.route &&
        item.protocol === choice.protocol &&
        supports(item),
    )
  );
}
