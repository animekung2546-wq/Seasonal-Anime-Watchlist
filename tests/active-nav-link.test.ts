import assert from "node:assert/strict";
import test from "node:test";

import * as activeNavLink from "../app/components/active-nav-link";

type IsActivePath = (pathname: string, href: string) => boolean;

test("matches navigation paths only at route boundaries", () => {
  const isActivePath = (
    activeNavLink as unknown as { isActivePath?: IsActivePath }
  ).isActivePath;

  assert.equal(typeof isActivePath, "function");
  assert.equal(isActivePath!("/", "/"), true);
  assert.equal(isActivePath!("/library", "/"), false);
  assert.equal(isActivePath!("/library", "/library"), true);
  assert.equal(isActivePath!("/library/item", "/library"), true);
  assert.equal(isActivePath!("/library-old", "/library"), false);
  assert.equal(isActivePath!("/profile-settings", "/profile"), false);
  assert.equal(isActivePath!("/discoveries", "/discover"), false);
});
