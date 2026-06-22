import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const files = {
  discover: new URL("../app/(app)/discover/page.tsx", import.meta.url),
  library: new URL("../app/(app)/library/page.tsx", import.meta.url),
  add: new URL("../app/components/add-anime-button.tsx", import.meta.url),
};

test("private catalog pages authenticate and await Next 16 search parameters", () => {
  for (const file of [files.discover, files.library]) {
    assert.equal(existsSync(file), true);
    const source = readFileSync(file, "utf8");
    assert.match(source, /await requireUser\(\)/);
    assert.match(source, /await searchParams/);
  }
});

test("discover additions expose action pending and result states", () => {
  assert.equal(existsSync(files.add), true);
  const source = readFileSync(files.add, "utf8");
  assert.match(source, /useActionState/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /disabled=\{pending \|\| state\.kind === "success"\}/);
});

test("invalid catalog filters retain a visible correction path", () => {
  for (const file of [files.discover, files.library]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /parsed\.message/);
    assert.match(source, /href="\/(discover|library)"/);
  }
});
