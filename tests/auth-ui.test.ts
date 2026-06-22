import assert from "node:assert/strict";
import test from "node:test";

import { createInFlightGuard, linkGoogleWithFeedback, publicAuthError } from "../lib/auth-ui";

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

test("Google linking sanitizes resolved and thrown failures and always releases pending", async () => {
  const raw = "provider leaked victim@example.com";
  let releases = 0;
  const resolved = await linkGoogleWithFeedback(async () => ({ error: { message: raw } }), () => { releases += 1; });
  const thrown = await linkGoogleWithFeedback(async () => { throw new Error(raw); }, () => { releases += 1; });
  const success = await linkGoogleWithFeedback(async () => ({ data: { ok: true } }), () => { releases += 1; });

  assert.equal(resolved, "ไม่สามารถเริ่มเชื่อมบัญชี Google ได้");
  assert.equal(thrown, "ไม่สามารถเริ่มเชื่อมบัญชี Google ได้");
  assert.equal(success, "");
  assert.equal(releases, 3);
  assert.doesNotMatch(resolved + thrown, /victim@example\.com|provider leaked/i);
});

test("the in-flight guard rejects overlapping auth operations synchronously", () => {
  const guard = createInFlightGuard();

  assert.equal(guard.acquire(), true);
  assert.equal(guard.acquire(), false);
  guard.release();
  assert.equal(guard.acquire(), true);
});
