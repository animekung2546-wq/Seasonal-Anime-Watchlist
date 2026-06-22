import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("container migrates then execs Next directly as PID 1", () => {
  const dockerfile = readFileSync("Dockerfile", "utf8");
  assert.match(
    dockerfile,
    /CMD \["sh", "-c", "npm run db:migrate && exec node node_modules\/next\/dist\/bin\/next start"\]/,
  );
  assert.doesNotMatch(dockerfile, /exec npm start/);
});
