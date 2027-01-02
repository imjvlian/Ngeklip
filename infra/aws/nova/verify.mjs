import { createHash } from "node:crypto";

export function accountHash(uid) {
  return createHash("sha256")
    .update("nova:" + uid)
    .digest("hex");
}

const allowed = new Set([
  "SUBSCRIPTION_STATE_ACTIVE",
  "SUBSCRIPTION_STATE_IN_GRACE_PERIOD",
  "SUBSCRIPTION_STATE_CANCELED",
]);

// uid comes exclusively from the authenticated session. Never trust a client plan.
export async function verify({
  uid,
  token,
  product,
  base,
  play,
  now = Date.now(),
  sandbox = false,
}) {
  if (!uid || !token || !product || !base) throw Error("Missing configuration");
  const receipt = await play.get(token);
  const free = { plan: "clipper" };
  if (
    !allowed.has(receipt.subscriptionState) ||
    (receipt.testPurchase != null && !sandbox) ||
    receipt.externalAccountIdentifiers?.obfuscatedExternalAccountId !==
      accountHash(uid)
  )
    return free;
  const line = receipt.lineItems?.find(
    (item) =>
      item.productId === product &&
      item.offerDetails?.basePlanId === base &&
      item.autoRenewingPlan &&
      Date.parse(item.expiryTime) > now,
  );
  if (!line) return free;
  if (receipt.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING")
    await play.ack(product, token);
  else if (
    receipt.acknowledgementState !== "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED"
  )
    return free;
  return { plan: "nova", expires: Date.parse(line.expiryTime) };
}

const root =
  "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.devbyjvlian.ngeklip/purchases/";
export function createHandler({
  supabase,
  publicKey,
  getGoogleToken,
  product,
  base,
  sandbox = false,
  send = fetch,
}) {
  if (
    !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(supabase) ||
    !publicKey ||
    !product ||
    !base
  )
    throw Error("Missing configuration");
  return async (request) => {
    const reply = (status, data = {}) =>
      Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
    const auth = request.headers.get("authorization");
    if (request.method !== "POST" || !auth?.startsWith("Bearer "))
      return reply(401);
    try {
      const { token } = await request.json();
      if (
        typeof token !== "string" ||
        !token ||
        token.length > 4096 ||
        /[\s/]/.test(token) ||
        /^\.+$/.test(token)
      )
        return reply(400);
      const options = (headers) => ({
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      const session = await send(
        supabase + "/auth/v1/user",
        options({ authorization: auth, apikey: publicKey }),
      );
      if (!session.ok) return reply(401);
      const user = await session.json();
      if (!user.id || !user.email || user.is_anonymous) return reply(403);
      const authorization = "Bearer " + (await getGoogleToken());
      const call = async (path, method) => {
        const response = await send(root + path, {
          ...options({ authorization }),
          method,
        });
        if (!response.ok) throw Error("Verification failed");
        return response;
      };
      const play = {
        get: async (t) =>
          (
            await call("subscriptionsv2/tokens/" + encodeURIComponent(t), "GET")
          ).json(),
        ack: (id, t) =>
          call(
            "subscriptions/" +
              encodeURIComponent(id) +
              "/tokens/" +
              encodeURIComponent(t) +
              ":acknowledge",
            "POST",
          ),
      };
      return reply(
        200,
        await verify({ uid: user.id, token, product, base, play, sandbox }),
      );
    } catch {
      return reply(503);
    }
  };
}
