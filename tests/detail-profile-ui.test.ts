import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("detail page keeps private note out of metadata and uses owner-scoped detail", () => {
  const page = read("../app/(app)/anime/[id]/page.tsx");
  assert.match(page, /getAnimeDetail\(database, user\.id, id\)/);
  assert.match(page, /if \(!item\) notFound\(\)/);
  assert.doesNotMatch(page, /generateMetadata/);
});

test("detail controls submit only the owned row id alongside editable values", () => {
  for (const component of ["progress-form", "rating-form", "note-form", "status-form"]) {
    const source = read(`../app/components/${component}.tsx`);
    assert.match(source, /useActionState/);
    assert.match(source, /name="userAnimeId"/);
    assert.doesNotMatch(source, /name="(?:userId|animeId|noteId)"/);
    assert.match(source, /aria-live="polite"/);
  }
});

test("profile page gates explicit Google linking and never renders tokens", () => {
  const page = read("../app/(app)/profile/page.tsx");
  const button = read("../app/components/google-link-button.tsx");
  assert.match(page, /canLinkGoogle/);
  assert.match(button, /linkGoogleAccount\(\)/);
  assert.doesNotMatch(page, /(?:accessToken|refreshToken|idToken)/);
});

test("profile renders a sanitized Google callback alert with a clean recovery link", () => {
  const page = read("../app/(app)/profile/page.tsx");
  assert.match(page, /searchParams: Promise/);
  assert.match(page, /hasGoogleLinkError\(await searchParams\)/);
  assert.match(page, /เชื่อมบัญชี Google ไม่สำเร็จ/);
  assert.match(page, /href="\/profile"/);
  assert.doesNotMatch(page, /\{[^}]*authError[^}]*\}/);
});
