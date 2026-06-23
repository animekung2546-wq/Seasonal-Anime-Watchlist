import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");

test("defines the cinema noir foundation tokens", () => {
  for (const [name, value] of [
    ["ink", "#08090d"],
    ["surface", "#17181d"],
    ["surface-raised", "#1d1f25"],
    ["paper", "#f5efe5"],
    ["coral", "#ff6245"],
  ]) {
    assert.match(css, new RegExp(`--${name}:\\s*${value}`));
  }
});

test("retains accessible motion and keyboard foundations", () => {
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /:focus-visible/);
  assert.match(layout, /<html[\s\S]*?lang="th"/);
  assert.match(layout, /<a\s+className="skip-link"\s+href="#main-content"/);
});

test("does not load remote CSS fonts or introduce disruptive animations", () => {
  assert.doesNotMatch(css, /@import\s+url\s*\(/i);
  assert.doesNotMatch(css, /animation(?:-name)?\s*:\s*[^;]*(?:glitch|marquee)/i);
});

test("keeps the bright coral catalog hover readable", () => {
  assert.match(
    css,
    /\.catalog-submit:hover\s*\{[^}]*background:\s*var\(--coral\);[^}]*color:\s*var\(--ink\);[^}]*\}/,
  );
});
