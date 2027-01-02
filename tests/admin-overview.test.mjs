import { test } from "node:test";
import assert from "node:assert/strict";
import { costs, summarize } from "../infra/aws/content/overview.mjs";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { defaults } from "../src/content-config.ts";

test("Account summary only exposes short references and server metadata", async () => {
  const now = Date.now();
  const first = {
    id: "12345678-private",
    email: "private@example.org",
    user_metadata: { plan: "nova" },
    created_at: new Date(now).toISOString(),
    last_sign_in_at: new Date(now - 10).toISOString(),
  };
  const summary = await summarize(
    async ({ page }) => ({
      data: {
        nextPage: page === 1 ? 2 : null,
        users:
          page === 1
            ? [first, { id: "anonymous", is_anonymous: true }]
            : [
                first,
                { id: "87654321-private", app_metadata: { plan: "Nova" } },
              ],
      },
    }),
    now,
  );
  assert.deepEqual([summary.total, summary.nova, summary.recent], [2, 1, 1]);
  assert.doesNotMatch(JSON.stringify(summary), /private|anonymous|example.org/);
  await assert.rejects(summarize(async () => ({ error: true })));
});
test("AWS only returns monthly cost budgets, preserves zero and omits account ID", async () => {
  const plan = {
    accountId: "123456789012",
    accountPlanRemainingCredits: { amount: 0, unit: "USD" },
  };
  const budget = {
    BudgetName: "beta",
    TimeUnit: "MONTHLY",
    BudgetType: "COST",
    BudgetLimit: { Amount: "10", Unit: "USD" },
    CalculatedSpend: { ActualSpend: { Unit: "USD", Amount: "0" } },
  };
  const result = await costs(async (_, op) =>
    op === "get-account-plan-state"
      ? plan
      : op === "get-free-tier-usage"
        ? { freeTierUsages: [] }
        : { Budgets: [budget, { ...budget, TimeUnit: "ANNUALLY" }] },
  );
  assert.equal(result.credits, 0);
  assert.deepEqual(result.budgets, [{ name: "beta", limit: 10, spent: 0 }]);
  assert.ok(!JSON.stringify(result).includes(plan.accountId));
  assert.equal((await costs(async () => plan)).budgets, null);
});
test("Admin previews and resets maintenance without publishing, rejects multiline input", async () => {
  const read = (file) =>
    readFileSync(
      new URL("../infra/aws/content/" + file, import.meta.url),
      "utf8",
    );
  const controls = Object.fromEntries(
    [...read("panel.html").matchAll(/\bid="([^"]+)"/g)].map(([, id]) => [
      id,
      { value: "", replaceChildren() {}, append() {} },
    ]),
  );
  const writes = [];
  runInNewContext(read("panel.js"), {
    document: {
      getElementById: (id) => controls[id],
      querySelectorAll: () => [],
      createElement: () => ({}),
    },
    confirm: () => true,
    fetch: async (url, init) => {
      if (init.method === "POST") writes.push(url);
      return {
        ok: true,
        json: async () =>
          url === "/state"
            ? { config: defaults, catalog: { items: [] }, url: "" }
            : { credits: 0 },
      };
    },
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(controls.save.disabled, true);
  controls.maintenance.onclick();
  assert.match(controls.preview.textContent, /pemeliharaan/);
  for (const k of ["rewarded", "interstitial", "youtubeAnalysis"])
    assert.equal(controls[k].checked, false);
  assert.equal(controls.save.disabled, false);
  controls.reset.onclick();
  assert.equal(controls.rewarded.checked, true);
  controls.announcement.value = "dua\nbaris";
  controls.controls.oninput();
  assert.equal(controls.save.disabled, true);
  assert.deepEqual(writes, []);
});
