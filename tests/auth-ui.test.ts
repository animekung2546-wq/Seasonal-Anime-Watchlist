import assert from "node:assert/strict";
import test from "node:test";

import { createInFlightGuard, publicAuthError } from "../lib/auth-ui";

test("auth errors are stable and never expose raw provider details", () => {
  const raw = "account not linked: victim@example.com";

  assert.equal(publicAuthError("login", raw), "Unable to sign in with those details.");
  assert.equal(publicAuthError("register", raw), "Unable to create your account.");
  assert.equal(
    publicAuthError("google", raw),
    "Google sign-in could not be completed. Try email sign-in or link Google from your profile.",
  );
  assert.doesNotMatch(publicAuthError("google", raw), /victim@example\.com|account not linked/i);
});

test("the in-flight guard rejects overlapping auth operations synchronously", () => {
  const guard = createInFlightGuard();

  assert.equal(guard.acquire(), true);
  assert.equal(guard.acquire(), false);
  guard.release();
  assert.equal(guard.acquire(), true);
});
