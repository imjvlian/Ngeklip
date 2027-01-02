import test from "node:test";
import assert from "node:assert/strict";
import { simulate } from "../infra/aws/nova/simulate.mjs";
import { accountHash, createHandler } from "../infra/aws/nova/verify.mjs";

test("Nova local scenarios and acknowledgement count", async () => {
  const rows = await simulate();
  assert.equal(rows.length, 12);
  assert.deepEqual(
    rows.map((r) => r.plan),
    [
      "nova",
      "nova",
      "clipper",
      "nova",
      "nova",
      "clipper",
      "clipper",
      "clipper",
      "clipper",
      "clipper",
      "clipper",
      "retry",
    ],
  );
  assert.deepEqual(
    rows.map((r) => r.acknowledgements),
    [1, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
  );
});

function fixture({
  testPurchase,
  expired = false,
  fail = false,
  login = true,
} = {}) {
  const calls = [];
  const handler = createHandler({
    supabase: "https://example.supabase.co",
    publicKey: "fixture",
    getGoogleToken: async () => "google",
    product: "nova",
    base: "monthly",
    send: async (url, options) => {
      calls.push([url, options.method, options.headers.authorization]);
      if (url.endsWith("/auth/v1/user"))
        return Response.json(
          { id: "alice", email: "example@example.org" },
          { status: login ? 200 : 401 },
        );
      if (options.method === "POST")
        return new Response(null, { status: fail ? 503 : 204 });
      return Response.json({
        testPurchase,
        subscriptionState: "SUBSCRIPTION_STATE_ACTIVE",
        acknowledgementState: "ACKNOWLEDGEMENT_STATE_PENDING",
        externalAccountIdentifiers: {
          obfuscatedExternalAccountId: accountHash("alice"),
        },
        lineItems: [
          {
            productId: "nova",
            offerDetails: { basePlanId: "monthly" },
            autoRenewingPlan: {},
            expiryTime: new Date(
              Date.now() + (expired ? -60000 : 60000),
            ).toISOString(),
          },
        ],
      });
    },
  });
  return {
    calls,
    run: () =>
      handler(
        new Request("https://example.org/nova/verify", {
          method: "POST",
          headers: { authorization: "Bearer session" },
          body: JSON.stringify({
            token: "test+token",
            uid: "mallory",
            plan: "nova",
          }),
        }),
      ),
  };
}
test("Nova uses authenticated identity, separate credentials and encoded Google requests", async () => {
  const { calls, run } = fixture();
  const res = await run();
  assert.equal((await res.json()).plan, "nova");
  assert.deepEqual(
    calls.map((c) => c[2]),
    ["Bearer session", "Bearer google", "Bearer google"],
  );
  assert.match(calls[1][0], /subscriptionsv2\/tokens\/test%2Btoken$/);
  assert.match(
    calls[2][0],
    /subscriptions\/nova\/tokens\/test%2Btoken:acknowledge$/,
  );
  assert.equal(calls[2][1], "POST");
});
test("No Google call on rejected session, no entitlement after failed acknowledgement", async () => {
  for (const [config, status, count] of [
    [{ login: false }, 401, 1],
    [{ fail: true }, 503, 3],
    [{ expired: true }, 200, 2],
    [{ testPurchase: {} }, 200, 2],
  ]) {
    const { run, calls } = fixture(config);
    const res = await run();
    assert.equal(res.status, status);
    assert.equal(calls.length, count);
    assert.deepEqual(
      await res.json(),
      status === 200 ? { plan: "clipper" } : {},
    );
  }
});
