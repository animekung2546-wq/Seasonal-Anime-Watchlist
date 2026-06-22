import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const progressControlsPath = new URL("../app/components/progress-controls.tsx", import.meta.url);
const animeCard = readFileSync(new URL("../app/components/anime-card.tsx", import.meta.url), "utf8");
const authForm = readFileSync(new URL("../app/(auth)/auth-form.tsx", import.meta.url), "utf8");

test("dashboard progress controls expose errors and pending state", () => {
  assert.equal(existsSync(progressControlsPath), true, "progress controls client component is required");
  const controls = readFileSync(progressControlsPath, "utf8");
  assert.match(controls, /useActionState/);
  assert.match(controls, /aria-live="polite"/);
  assert.match(controls, /role=\{state\.error \? "alert" : "status"\}/);
  assert.match(controls, /disabled=\{[^}]*pending/);
  assert.match(animeCard, /<ProgressControls/);
});

test("authentication form does not introduce a nested main landmark", () => {
  assert.doesNotMatch(authForm, /return\s*\(\s*<main\b/);
});

test("successful email authentication navigates home while resolved errors do not", () => {
  assert.match(authForm, /import \{ useRouter \} from "next\/navigation"/);
  assert.match(authForm, /const router = useRouter\(\)/);
  assert.match(
    authForm,
    /if \(result\.error\) \{[\s\S]*?setError\([\s\S]*?\);[\s\S]*?return;[\s\S]*?\}[\s\S]*?router\.replace\("\/"\);[\s\S]*?router\.refresh\(\);/,
  );
});
