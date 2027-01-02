import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  creatorSchema,
  emptyCreator,
  profileError,
  usernameTaken,
  usernameCandidate,
  scheduleUsernameCheck,
} from "../src/creator-profile.ts";
import {
  authConsent,
  legalVersion,
  legalContent,
  supportEmail,
} from "../src/legal.ts";
const input = {
  ...emptyCreator,
  display_name: " Raka Putra ",
  username: " @RaKa_27 ",
};
test("creator registration normalizes handles and sends only allowed fields", () => {
  assert.deepEqual(
    creatorSchema.parse({ ...input, owner_id: "x", plan: "nova" }),
    { ...emptyCreator, display_name: "Raka Putra", username: "raka_27" },
  );
  assert.equal(profileError({ code: "23505" }), usernameTaken);
});
test("reject invalid profile details and keep bio and category optional", () => {
  for (const patch of [
    { display_name: "  " },
    { display_name: "a".repeat(41) },
    { display_name: "a\nb" },
    { username: "a b" },
    { username: "ab" },
    { username: "a".repeat(25) },
    { category: "unknown" },
    { bio: "x".repeat(141) },
  ])
    assert.equal(
      creatorSchema.safeParse({ ...input, ...patch }).success,
      false,
    );
  assert.equal(
    creatorSchema.safeParse({ ...input, category: "Podcast", bio: "Halo" })
      .success,
    true,
  );
});
test("login and signup require both consents", () => {
  for (const flags of [
    [false, false],
    [true, false],
    [false, true],
  ])
    assert.equal(authConsent(...flags), null);
  assert.ok(authConsent(true, true));
});
test("signup consent versions match the database trigger", () => {
  const sql = readFileSync(
    new URL(
      "../supabase/migrations/20270102000300_require_email_consent.sql",
      import.meta.url,
    ),
    "utf8",
  );
  const consent = authConsent(true, true);
  assert.equal(consent.privacy, legalVersion);
  assert.equal(sql.includes(JSON.stringify(consent)), true);
  assert.ok(
    legalContent.terms.length &&
      legalContent.privacy.length &&
      supportEmail.includes("@"),
  );
});

test("username lookup skips guests, invalid names and own name", () => {
  assert.equal(usernameCandidate("aa", true).state, "invalid");
  assert.equal(usernameCandidate("raka", false).state, "idle");
  assert.equal(usernameCandidate(" @Raka ", true, "raka").state, "own");
  assert.equal(usernameCandidate(" @Raka ", true).candidate, "raka");
});
test("username lookup ignores cancelled, late and timed out results", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const results = [];
  const publish = (r) => results.push(r);
  scheduleUsernameCheck(async () => true, publish)();
  let resolve;
  const cancel = scheduleUsernameCheck(
    () => new Promise((r) => (resolve = r)),
    publish,
  );
  t.mock.timers.tick(450);
  cancel();
  resolve(true);
  scheduleUsernameCheck(async () => false, publish);
  t.mock.timers.tick(450);
  await Promise.resolve();
  scheduleUsernameCheck(async () => true, publish);
  t.mock.timers.tick(450);
  await Promise.resolve();
  scheduleUsernameCheck(() => new Promise(() => {}), publish);
  t.mock.timers.tick(450);
  t.mock.timers.tick(8000);
  assert.deepEqual(results, ["taken", "available", "offline"]);
});
