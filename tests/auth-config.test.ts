import assert from "node:assert/strict";
import test from "node:test";
import type Database from "better-sqlite3";

import {
  accountSecurityPolicy,
  createAuthOptions,
  resolveAuthEnvironment,
} from "../lib/auth-options";

test("auth policy encrypts OAuth tokens and disables implicit linking", () => {
  assert.equal(accountSecurityPolicy.encryptOAuthTokens, true);
  assert.equal(accountSecurityPolicy.accountLinking?.enabled, true);
  assert.equal(accountSecurityPolicy.accountLinking?.disableImplicitLinking, true);
  assert.deepEqual(accountSecurityPolicy.accountLinking?.trustedProviders, ["google"]);
  assert.equal(accountSecurityPolicy.accountLinking?.allowDifferentEmails, false);

  const options = createAuthOptions(null as unknown as Database.Database, {
    NODE_ENV: "test",
    BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
    BETTER_AUTH_URL: "http://localhost:3000",
  });
  assert.equal(options.account?.encryptOAuthTokens, true);
  assert.equal(options.account?.accountLinking?.disableImplicitLinking, true);
  assert.equal(options.plugins?.at(-1)?.id, "next-cookies");
});

test("Google is disabled unless both credentials are configured", () => {
  assert.equal(resolveAuthEnvironment({ NODE_ENV: "development" }).googleEnabled, false);
  assert.equal(
    resolveAuthEnvironment({
      NODE_ENV: "development",
      GOOGLE_CLIENT_ID: "client",
    }).googleEnabled,
    false,
  );
  assert.equal(
    resolveAuthEnvironment({
      NODE_ENV: "development",
      GOOGLE_CLIENT_ID: "client",
      GOOGLE_CLIENT_SECRET: "secret",
    }).googleEnabled,
    true,
  );
});

test("production requires a secret and an absolute HTTP(S) auth URL", () => {
  assert.throws(
    () => resolveAuthEnvironment({ NODE_ENV: "production", BETTER_AUTH_URL: "https://example.com" }),
    /BETTER_AUTH_SECRET/,
  );
  assert.throws(
    () =>
      resolveAuthEnvironment({
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: "too-short",
        BETTER_AUTH_URL: "https://example.com",
      }),
    /at least 32 characters/,
  );
  assert.throws(
    () =>
      resolveAuthEnvironment({
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
      }),
    /BETTER_AUTH_URL/,
  );
  assert.throws(
    () =>
      resolveAuthEnvironment({
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
        BETTER_AUTH_URL: "not-a-url",
      }),
    /BETTER_AUTH_URL/,
  );
  assert.throws(
    () =>
      resolveAuthEnvironment({
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
        BETTER_AUTH_URL: "ftp://example.com",
      }),
    /BETTER_AUTH_URL/,
  );

  const config = resolveAuthEnvironment({
    NODE_ENV: "production",
    BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
    BETTER_AUTH_URL: "https://example.com",
  });
  assert.equal(config.secret, "0123456789abcdef0123456789abcdef");
  assert.equal(config.baseURL, "https://example.com");
});

test("production build phase can compile without runtime auth secrets", () => {
  assert.doesNotThrow(() =>
    resolveAuthEnvironment({
      NODE_ENV: "production",
      NEXT_PHASE: "phase-production-build",
    }),
  );

  assert.throws(
    () =>
      resolveAuthEnvironment({
        NODE_ENV: "production",
        NEXT_PHASE: "phase-production-server",
      }),
    /BETTER_AUTH_SECRET/,
  );
});
