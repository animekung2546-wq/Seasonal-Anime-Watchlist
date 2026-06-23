import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
const activeNavLinkUrl = new URL("../app/components/active-nav-link.tsx", import.meta.url);
const activeNavLink = existsSync(activeNavLinkUrl) ? readFileSync(activeNavLinkUrl, "utf8") : "";
const appNav = readFileSync(new URL("../app/components/app-nav.tsx", import.meta.url), "utf8");
const authForm = readFileSync(new URL("../app/(auth)/auth-form.tsx", import.meta.url), "utf8");
const dashboard = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const animeCard = readFileSync(new URL("../app/components/anime-card.tsx", import.meta.url), "utf8");
const discoverPoster = readFileSync(new URL("../app/components/discover-poster.tsx", import.meta.url), "utf8");
const library = readFileSync(new URL("../app/(app)/library/page.tsx", import.meta.url), "utf8");
const discoverForm = readFileSync(new URL("../app/components/discover-form.tsx", import.meta.url), "utf8");
const libraryFilters = readFileSync(new URL("../app/components/library-filters.tsx", import.meta.url), "utf8");
const detail = readFileSync(new URL("../app/(app)/anime/[id]/page.tsx", import.meta.url), "utf8");
const profile = readFileSync(new URL("../app/(app)/profile/page.tsx", import.meta.url), "utf8");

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

test("marks the active application navigation link for assistive technology", () => {
  assert.match(activeNavLink, /usePathname/);
  assert.match(activeNavLink, /aria-current=\{active \? "page" : undefined\}/);
  assert.match(appNav, /<ActiveNavLink href=\{href\} key=\{href\}>/);
});

test("uses semantic cinema-noir auth presentation classes", () => {
  assert.match(authForm, /className="auth-screen"/);
  assert.match(authForm, /className="auth-panel"/);
  assert.doesNotMatch(authForm, /violet-/);
});

test("presents the first watching title as a spotlight followed by a queue", () => {
  assert.match(dashboard, /const \[spotlight, \.\.\.queue\] = watching/);
  assert.match(dashboard, /<AnimeCard anime=\{spotlight\} index=\{0\} variant="spotlight"/);
  assert.match(dashboard, /\{queue\.length > 0 \? \(/);
  assert.match(dashboard, /<div className="screening-queue" role="list" aria-label="[^"]+">/);
  assert.match(dashboard, /queue\.map\(\(anime, index\) =>[\s\S]*?<AnimeCard anime=\{anime\} index=\{index \+ 1\} variant="queue"/);
  assert.match(dashboard, /\) : null\}/);
});

test("anime cards expose explicit spotlight and queue variants", () => {
  assert.match(animeCard, /variant: "spotlight" \| "queue"/);
  assert.match(animeCard, /anime-card anime-card--\$\{variant\}/);
  assert.match(animeCard, /<article[\s\S]*?role=\{variant === "queue" \? "listitem" : undefined\}/);
});

test("anime card titles sit beneath the watching section heading", () => {
  assert.match(dashboard, /<h2 id="watching-title">/);
  assert.match(animeCard, /<h3 className="card-title"><Link[\s\S]*?<\/Link><\/h3>/);
  assert.doesNotMatch(animeCard, /<h2><Link/);
  assert.match(css, /\.card-title\s*\{/);
  assert.match(css, /\.card-title a\s*\{/);
});

test("catalog pages use poster cards and shared control strips", () => {
  assert.match(discoverPoster, /className="cinema-poster-card"/);
  assert.match(library, /className="library-poster-card"/);
  assert.match(discoverForm, /className="catalog-form catalog-control-strip"/);
  assert.match(libraryFilters, /className="catalog-form catalog-control-strip library-filter-form"/);
});

test("discover grid has responsive hierarchy and centered pagination states", () => {
  assert.match(css, /\.private-progress-badge/);
  assert.match(css, /\.discover-grid-status/);
  assert.match(css, /\.result-grid\s*\{[^}]*repeat\(4/);
});

test("detail and profile use cinema noir control surfaces", () => {
  assert.match(detail, /className="detail-form-grid detail-control-console"/);
  assert.match(profile, /className="profile-account-grid"/);
  assert.doesNotMatch(detail, /generateMetadata/);
});
