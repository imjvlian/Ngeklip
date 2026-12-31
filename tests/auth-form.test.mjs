import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validateAuth,
  authOutcome,
  connectionError,
} from "../src/auth-form.ts";

test("email validation accepts surrounding spaces and rejects incomplete addresses", () => {
  for (const mail of [
    "",
    "name",
    "@example.org",
    "x@y",
    "a@b@c.org",
    "a@b..org",
    "x y@example.org",
  ])
    assert.equal(validateAuth("login", mail, "secret")?.field, "email");
  assert.equal(validateAuth("login", " test+1@example.org ", "secret"), null);
});

test("existing accounts can sign in with shorter passwords", () => {
  const mail = "me@example.org";
  assert.equal(validateAuth("login", mail, "")?.field, "password");
  assert.equal(validateAuth("login", mail, "1234567"), null);
  assert.equal(validateAuth("register", mail, "1234567")?.field, "password");
  assert.equal(validateAuth("register", mail, "12345678"), null);
});

test("only a session completes sign-in, unverified users get a confirmation step", () => {
  const response = { data: { session: null }, error: null };
  assert.equal(authOutcome("register", response).state, "confirm");
  assert.equal(authOutcome("login", response).state, "error");
  for (const mode of ["login", "register"]) {
    assert.equal(
      authOutcome(mode, { ...response, error: { code: "email_not_confirmed" } })
        .state,
      "confirm",
    );
    assert.equal(
      authOutcome(mode, { ...response, data: { session: {} } }).state,
      "signed-in",
    );
  }
});

test("auth errors expose only curated feedback", () => {
  const fail = (status, code) =>
    authOutcome("register", {
      data: { session: null },
      error: { status, code, message: "private user details" },
    }).message;
  assert.match(fail(429), /Terlalu banyak/);
  assert.match(fail(422, "weak_password"), /lebih kuat/);
  assert.equal(fail(503), connectionError);
  assert.equal(fail(0), connectionError);
  assert.doesNotMatch(fail(400), /private/);
});
