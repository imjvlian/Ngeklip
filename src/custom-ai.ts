import { z } from "zod";

const name = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[\p{L}\p{N} ._()-]+$/u);
const base = z
  .string()
  .trim()
  .max(256)
  .transform((value) =>
    value
      .replace(/\/+$/, "")
      .replace(/^https:\/\/[^/]+/i, (host) => host.toLowerCase()),
  )
  .pipe(
    z
      .string()
      .regex(
        /^https:\/\/[a-z0-9.-]+(?::[0-9]+)?(?:\/[a-zA-Z0-9_~-][a-zA-Z0-9._~-]*)*$/,
      ),
  );

export const customProvider = z.strictObject({ name, base });
export type CustomProvider = z.infer<typeof customProvider>;
export function customId(item: CustomProvider) {
  return "custom:" + item.base;
}

export function readCustom(raw: string | null): CustomProvider[] {
  if (!raw) return [];
  return z.array(customProvider).parse(JSON.parse(raw));
}
