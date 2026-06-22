import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { betterAuth } from "better-auth";
import Database from "better-sqlite3";

import { createAuthOptions } from "../lib/auth-options";

const origin = "http://localhost:3000";

function cookieHeader(response: Response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1)[0])
    .join("; ");
}

test("Better Auth signs up, signs in, and resolves a database session", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "auth-flow-"));
  const file = path.join(dir, "test.sqlite");
  let db: Database.Database | undefined;

  try {
    execFileSync(process.execPath, ["scripts/migrate.mjs"], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_PATH: file },
      stdio: "pipe",
    });
    db = new Database(file);
    db.pragma("foreign_keys = ON");
    const auth = betterAuth(
      createAuthOptions(db, {
        NODE_ENV: "test",
        BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
        BETTER_AUTH_URL: origin,
      }),
    );

    const signUp = await auth.handler(
      new Request(`${origin}/api/auth/sign-up/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin },
        body: JSON.stringify({
          name: "Test User",
          email: "test@example.com",
          password: "correct-horse-battery-staple",
        }),
      }),
    );
    assert.equal(signUp.status, 200, await signUp.text());

    const passwordAccount = db
      .prepare(`SELECT password FROM account WHERE providerId = 'credential'`)
      .get() as { password: string } | undefined;
    assert.ok(passwordAccount?.password);
    assert.notEqual(passwordAccount.password, "correct-horse-battery-staple");

    const signIn = await auth.handler(
      new Request(`${origin}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { "content-type": "application/json", origin },
        body: JSON.stringify({
          email: "test@example.com",
          password: "correct-horse-battery-staple",
        }),
      }),
    );
    assert.equal(signIn.status, 200, await signIn.text());
    const cookies = cookieHeader(signIn);
    assert.ok(cookies);

    const sessionResponse = await auth.handler(
      new Request(`${origin}/api/auth/get-session`, {
        headers: { cookie: cookies },
      }),
    );
    assert.equal(sessionResponse.status, 200);
    const session = (await sessionResponse.json()) as {
      user: { email: string };
    };
    assert.equal(session.user.email, "test@example.com");
  } finally {
    db?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
