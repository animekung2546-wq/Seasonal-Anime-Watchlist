import assert from "node:assert/strict";
import test from "node:test";

import {
  integerField,
  ownedMutationInput,
  publicActionError,
} from "../lib/library-action";

test("action errors expose allowlisted validation messages but sanitize internals", () => {
  assert.deepEqual(publicActionError(new Error("Not found")), { error: "Not found" });
  assert.deepEqual(publicActionError(new Error("SQLITE_CONSTRAINT: private schema")), {
    error: "Unable to update library",
  });
  assert.deepEqual(publicActionError("not an error"), {
    error: "Unable to update library",
  });
});

test("owned mutation input ignores forged user identity from FormData", () => {
  const formData = new FormData();
  formData.set("userAnimeId", "owned-row");
  formData.set("userId", "forged-user");
  assert.deepEqual(ownedMutationInput("session-user", formData), {
    userId: "session-user",
    userAnimeId: "owned-row",
  });
});

test("integer fields reject non-canonical and unsafe values", () => {
  for (const raw of ["", "1.5", "1e2", "+1", "9007199254740992"]) {
    const formData = new FormData();
    formData.set("value", raw);
    assert.throws(() => integerField(formData, "value"), /Invalid input/);
  }
});
