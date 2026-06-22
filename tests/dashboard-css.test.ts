import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");

test("root layout declares the configured smooth scroll behavior", () => {
  assert.match(css, /html\s*\{[^}]*scroll-behavior:\s*smooth;/);
  assert.match(layout, /<html[\s\S]*?data-scroll-behavior="smooth"/);
});

test("navigation tap targets stay at least 44px at every breakpoint", () => {
  for (const selector of [".nav-links a", ".nav-signout"]) {
    const declarations = Array.from(
      css.matchAll(new RegExp(`${selector.replace(".", "\\.")}[^{}]*\\{[^}]*min-height:\\s*(\\d+)px`, "g")),
      (match) => Number(match[1]),
    );

    assert.ok(declarations.length > 0, `${selector} must define a min-height`);
    assert.ok(
      declarations.every((height) => height >= 44),
      `${selector} min-height must stay at least 44px; found ${declarations.join(", ")}`,
    );
  }
});
