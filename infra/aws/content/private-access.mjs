import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { accountHash, createHandler } from "../nova/verify.mjs";
import { hash } from "../../../scripts/catalog.mjs";
import { catalogKey, digest } from "../../../src/audio-catalog.ts";
import { privateCatalog, privatePath } from "./private-catalog.mjs";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const reply = (status, value = {}) => Response.json(value, { status, headers });
const ticketId = z.string().regex(/^[a-f0-9]{32}$/);
const target = z.strictObject({
  id: catalogKey,
  version: z.int().positive(),
  sha256: digest,
});
const download = target.extend({
  ticket: ticketId.optional(),
  token: z.string().min(1).max(4096).optional(),
});
const callback = z.strictObject({
  userid: ticketId,
  eventId: z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/),
  timestamp: z.string().regex(/^\d{10,13}$/),
  rewards: z.literal("1"),
  signature: ticketId,
});
const file = (id) => "tickets/" + id + ".json";
const matches = (a, b) =>
  a.id === b.id && a.version === b.version && a.sha256 === b.sha256;
const json = (value) => Buffer.from(JSON.stringify(value));

// The LevelPlay callback is a separate endpoint. Never accept an SDK event as proof.
export function createAccess({ store, bucket, authenticate, nova, secret }) {
  if (
    !store ||
    !bucket ||
    typeof authenticate !== "function" ||
    typeof nova !== "function"
  )
    throw Error("Missing dependencies");
  async function ticket(id) {
    const obj = await store.read(bucket, file(id));
    if (!obj?.etag) return null;
    return { etag: obj.etag, data: JSON.parse(obj.raw.toString("utf8")) };
  }
  async function reward(request) {
    if (!secret || request.method !== "GET") return reply(403);
    const params = new URL(request.url).searchParams;
    const parsed = callback.safeParse(Object.fromEntries(params));
    if (!parsed.success || params.size !== 5) return reply(400);
    const { userid, eventId, timestamp, rewards, signature } = parsed.data;
    // Signature format required by LevelPlay S2S.
    const expected = createHash("md5")
      .update(timestamp + eventId + userid + rewards + secret)
      .digest();
    if (!timingSafeEqual(expected, Buffer.from(signature, "hex")))
      return reply(403);
    const current = await ticket(userid);
    if (!current) return reply(404);
    const ack = () => new Response(eventId + ":OK", { headers });
    if (current.data.event)
      return current.data.event === eventId ? ack() : reply(409);
    const event = "events/" + hash(eventId) + ".json";
    if (!(await store.write(bucket, event, json({ userid })))) {
      const existing = await store.read(bucket, event);
      if (
        !existing ||
        JSON.parse(existing.raw.toString("utf8")).userid !== userid
      )
        return reply(409);
    }
    if (
      !(await store.write(
        bucket,
        file(userid),
        json({ ...current.data, event: eventId }),
        current.etag,
      ))
    ) {
      if ((await ticket(userid))?.data.event !== eventId) return reply(409);
    }
    return ack();
  }
  return async (request) => {
    try {
      const path = new URL(request.url).pathname;
      if (path === "/assets/reward") return await reward(request);
      if (
        request.method !== "POST" ||
        !["/assets/list", "/assets/ticket", "/assets/download"].includes(path)
      )
        return reply(404);
      const auth = request.headers.get("authorization");
      if (!auth?.startsWith("Bearer ")) return reply(401);
      const uid = await authenticate(auth);
      if (!uid) return reply(401);
      const { data } = await privateCatalog(store, bucket);
      if (path === "/assets/list") return reply(200, data);
      const parsed = (path === "/assets/ticket" ? target : download).safeParse(
        await request.json().catch(() => null),
      );
      if (!parsed.success) return reply(400);
      const input = parsed.data;
      const entry = data.items.find((e) => matches(e.item, input));
      if (!entry) return reply(404);
      const { tier, item } = entry;
      const owner = accountHash(uid);
      if (path === "/assets/ticket") {
        if (tier !== "rewarded" || !secret) return reply(403);
        const id = randomBytes(16).toString("hex");
        if (!(await store.write(bucket, file(id), json({ owner, ...input }))))
          return reply(409);
        return reply(201, { ticket: id });
      }
      let claim;
      if (input.token && !input.ticket) {
        const verified = await nova(auth, input.token);
        if (
          verified?.plan !== "nova" ||
          !Number.isSafeInteger(verified.expires) ||
          verified.expires <= Date.now()
        )
          return reply(403);
      } else if (input.ticket && !input.token && tier === "rewarded") {
        claim = await ticket(input.ticket);
        if (!claim || claim.data.owner !== owner || !matches(claim.data, item))
          return reply(403);
        if (!claim.data.event) return reply(425);
        if (claim.data.used) return reply(409);
      } else return reply(403);
      const obj = await store.read(bucket, privatePath(item));
      if (
        !obj ||
        obj.raw.length !== item.bytes ||
        hash(obj.raw) !== item.sha256
      )
        return reply(503);
      if (
        claim &&
        !(await store.write(
          bucket,
          file(input.ticket),
          json({ ...claim.data, used: true }),
          claim.etag,
        ))
      )
        return reply(409);
      return new Response(obj.raw, {
        headers: {
          ...headers,
          "Content-Type": "application/octet-stream",
          "Content-Length": String(item.bytes),
        },
      });
    } catch {
      return reply(503);
    }
  };
}

// Only server configuration can supply these dependencies.
export function privateApi({ store, bucket, secret, google }) {
  const verify = createHandler({ ...google, sandbox: false });
  return createAccess({
    store,
    bucket,
    secret,
    async authenticate(authorization) {
      const res = await fetch(google.supabase + "/auth/v1/user", {
        headers: { authorization, apikey: google.publicKey },
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return;
      const user = await res.json();
      return user.email && !user.is_anonymous ? user.id : undefined;
    },
    async nova(authorization, token) {
      const res = await verify(
        new Request("https://internal/nova/verify", {
          method: "POST",
          headers: { authorization },
          body: JSON.stringify({ token }),
        }),
      );
      if (res.ok) return res.json();
    },
  });
}
