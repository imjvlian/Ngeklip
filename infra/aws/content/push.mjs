import { randomUUID } from "node:crypto";
import { z } from "zod";
import { pushKeys, selectedPush } from "../../../src/settings-menu.ts";
const text = (max) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]*$/);
const draft = z.strictObject({
  category: z.enum(pushKeys),
  title: text(60),
  body: text(180),
});
export function payload(input) {
  const data = draft.parse(input);
  return {
    message: {
      topic: "ngeklip_" + data.category,
      data,
      android: {
        priority: "NORMAL",
        ttl: "86400s",
        collapse_key: data.category,
      },
    },
  };
}

export function createPush({
  env = process.env,
  send = fetch,
  now = Date.now,
} = {}) {
  const project = env.NGEKLIP_FCM_PROJECT;
  const token = env.NGEKLIP_FCM_ACCESS_TOKEN;
  const enabled =
    env.NGEKLIP_FCM_SEND === "1" &&
    /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project ?? "") &&
    !!token;
  let pending,
    last = -Infinity;
  return async (input) => {
    if (input.action === "preview") {
      const { data } = z
        .strictObject({ action: z.literal("preview"), data: draft })
        .parse(input);
      const body = payload(data);
      const examples = [
        {
          name: "Pilihan sesuai",
          allowed: true,
          values: { pushConsent: true, [data.category]: true },
        },
        {
          name: "Kategori lain",
          allowed: true,
          values: {
            pushConsent: true,
            [data.category === "promo" ? "news" : "promo"]: true,
          },
        },
        { name: "Belum menyetujui", allowed: true, values: { promo: true } },
        {
          name: "Diblokir Android",
          allowed: false,
          values: { pushConsent: true, [data.category]: true },
        },
      ];
      pending = enabled
        ? { id: randomUUID(), body, until: now() + 120000 }
        : undefined;
      return {
        data,
        examples: examples.map((x) => ({
          name: x.name,
          eligible: x.allowed && selectedPush(x.values).includes(data.category),
        })),
        id: pending?.id ?? null,
      };
    }
    const { id } = z
      .strictObject({ action: z.literal("send"), id: z.uuid() })
      .parse(input);
    if (
      !enabled ||
      pending?.id !== id ||
      pending.until <= now() ||
      now() - last < 60000
    )
      throw Error("Unavailable");
    const body = pending.body;
    pending = undefined;
    last = now();
    const response = await send(
      "https://fcm.googleapis.com/v1/projects/" + project + "/messages:send",
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        headers: {
          authorization: "Bearer " + token,
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
      },
    );
    if (!response.ok || !(await response.json()).name)
      throw Error("Not confirmed");
    return { accepted: true };
  };
}
