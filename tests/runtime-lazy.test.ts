import assert from "node:assert/strict";
import test from "node:test";
import type Database from "better-sqlite3";

import { createAuthGetter } from "../lib/auth-runtime";
import { createDatabaseGetter } from "../lib/db-runtime";

test("database construction is deferred until the first getter call", () => {
  let opens = 0;
  const database = { pragma() {} } as unknown as Database.Database;
  const getDb = createDatabaseGetter(() => {
    opens += 1;
    return database;
  });

  assert.equal(opens, 0);
  assert.equal(getDb(), database);
  assert.equal(getDb(), database);
  assert.equal(opens, 1);
});

test("auth construction does not obtain the database before runtime use", () => {
  let opens = 0;
  const getAuth = createAuthGetter(
    () => {
      opens += 1;
      return null as unknown as Database.Database;
    },
    () => ({
      NODE_ENV: "test",
      BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
      BETTER_AUTH_URL: "http://localhost:3000",
    }),
  );

  assert.equal(opens, 0);
  getAuth();
  assert.equal(opens, 1);
});
