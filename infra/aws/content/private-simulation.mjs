import { createHash, randomBytes } from "node:crypto";
import { createAccess } from "./private-access.mjs";
import { managePrivate } from "./private-catalog.mjs";
import { hash } from "../../../scripts/catalog.mjs";
import { initialStyle } from "../../../src/clip.ts";
import { savedTemplateSchema } from "../../../src/edit-template.ts";

// Only synthetic templates and an isolated, conditional in-memory store.
export function fixture() {
  const objects = new Map();
  let revision = 0;
  const store = {
    async read(_, k) {
      return objects.get(k) ?? null;
    },
    async write(_, k, raw, etag) {
      if (objects.get(k)?.etag !== etag) return false;
      objects.set(k, { raw, etag: String(++revision) });
      return true;
    },
  };
  const secret = randomBytes(32).toString("hex");
  const api = createAccess({
    store,
    bucket: "demo",
    secret,
    authenticate: async (auth) =>
      ({ "Bearer alice": "alice", "Bearer bob": "bob" })[auth],
    nova: async (auth, token) => ({
      plan:
        auth === "Bearer alice" && ["active", "expired"].includes(token)
          ? "nova"
          : "clipper",
      expires: Date.now() + (token === "expired" ? -1 : 60000),
    }),
  });
  const post = (path, input = {}, user = "alice") =>
    api(
      new Request("https://example.invalid/assets/" + path, {
        method: "POST",
        headers: { authorization: "Bearer " + user },
        body: JSON.stringify(input),
      }),
    );
  function reward(userid, eventId = "example", valid = true) {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHash("md5")
      .update(timestamp + eventId + userid + "1" + (valid ? secret : "invalid"))
      .digest("hex");
    return api(
      new Request(
        "https://example.invalid/assets/reward?" +
          new URLSearchParams({
            timestamp,
            eventId,
            userid,
            rewards: "1",
            signature,
          }),
      ),
    );
  }
  async function publish(tier, revision) {
    const { fit, ...style } = initialStyle;
    const bytes = Buffer.from(
      JSON.stringify(
        savedTemplateSchema.parse({
          version: 1,
          title: "Demo",
          style: { ...style, caption: "Demo " + tier },
        }),
      ),
    );
    const target = { id: "demo-" + tier, sha256: hash(bytes), version: 1 };
    const item = {
      ...target,
      bytes: bytes.length,
      type: "template",
      name: "Demo",
      creator: "Ngeklip",
      category: "Test",
      license: "Ngeklip Originals",
    };
    await managePrivate(
      store,
      "demo",
      { ...target, action: "publish", tier, revision },
      { item, tier, bytes },
      async () => {},
    );
    return target;
  }
  return { post, store, objects, reward, publish };
}

export async function simulateAccess() {
  const { post, reward, publish } = fixture();
  const paid = await publish("nova", 0);
  const ad = await publish("rewarded", 1);
  const { ticket } = await (await post("ticket", ad)).json();
  const claim = { ...ad, ticket };
  const rows = [];
  async function check(label, request, status) {
    const res = await request;
    rows.push({ label, ok: res.status === status });
  }
  await check(
    "Nova aktif",
    post("download", { ...paid, token: "active" }),
    200,
  );
  await check(
    "Nova kedaluwarsa",
    post("download", { ...paid, token: "expired" }),
    403,
  );
  await check(
    "Token ditolak",
    post("download", { ...paid, token: "invalid" }),
    403,
  );
  await check("Menunggu konfirmasi iklan", post("download", claim), 425);
  await check("Konfirmasi tidak sah", reward(ticket, "example", false), 403);
  await check("Iklan dikonfirmasi", reward(ticket), 200);
  await check("Akun berbeda ditolak", post("download", claim, "bob"), 403);
  const pair = await Promise.all([
    post("download", claim),
    post("download", claim),
  ]);
  rows.push({
    label: "Dua permintaan, satu unduhan",
    ok:
      pair
        .map((r) => r.status)
        .sort()
        .join() === "200,409",
  });
  await check(
    "Konfirmasi duplikat diterima tanpa menambah hak",
    reward(ticket),
    200,
  );
  await check("Hak sudah dipakai", post("download", claim), 409);
  return rows;
}
if (import.meta.main) console.table(await simulateAccess());
