# Cinema Noir UI Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refresh every application page with the approved Cinema Noir visual system and Spotlight + Queue dashboard without changing business logic, routes, database access, or Server Actions.

**Architecture:** Keep the current Next.js App Router and component boundaries. Extend existing presentation components with small visual variants, centralize the new look in `app/globals.css`, and add one client navigation link component for route-aware active states. Existing repositories, validation, actions, authentication, and data flow remain unchanged.

**Tech Stack:** Next.js 16.2.9, React 19.2.4, TypeScript 5, Tailwind CSS 4, existing CSS variables, Node test runner through tsx.

---

## File map

- `app/globals.css`: Cinema Noir tokens, layout, cards, forms, motion, and responsive rules.
- `app/layout.tsx`: root theme metadata and unchanged landmark structure.
- `app/components/active-nav-link.tsx`: route-aware active navigation state.
- `app/components/app-nav.tsx`: cinema wordmark and navigation composition.
- `app/(auth)/auth-form.tsx`: semantic Cinema Noir auth classes; auth behavior stays intact.
- `app/page.tsx`: Spotlight + Queue composition.
- `app/components/anime-card.tsx`: `spotlight` and `queue` presentation variants.
- `app/components/progress-controls.tsx`: shared progress visual treatment.
- `app/(app)/discover/page.tsx`, `app/(app)/library/page.tsx`: poster-first catalog markup.
- `app/(app)/anime/[id]/page.tsx`, `app/(app)/profile/page.tsx`: detail console and quieter account panels.
- `tests/cinema-noir-ui.test.ts`: source-contract tests for design-critical semantics and accessibility.

Do not add a component framework, animation package, icon package, font package, theme switcher, or client state store.

### Task 1: Establish Cinema Noir tokens and global foundation

**Files:**
- Modify: `app/globals.css`
- Modify: `app/layout.tsx`
- Create: `tests/cinema-noir-ui.test.ts`

- [ ] **Step 1: Write the failing token and accessibility test**

Create `tests/cinema-noir-ui.test.ts`:

```ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");

test("Cinema Noir tokens and motion policy are global", () => {
  for (const declaration of [
    "--ink: #08090d",
    "--surface: #17181d",
    "--surface-raised: #1d1f25",
    "--paper: #f5efe5",
    "--coral: #ff6245",
  ]) assert.match(css, new RegExp(declaration.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /:focus-visible/);
  assert.match(layout, /lang="th"/);
  assert.match(layout, /className="skip-link"/);
});

test("Cinema Noir uses no new remote font or visual dependency", () => {
  assert.doesNotMatch(css, /@import\s+url/);
  assert.doesNotMatch(css, /animation-name:\s*(glitch|marquee)/);
});
```

- [ ] **Step 2: Run the focused test and confirm the token mismatch**

Run: `npm test -- tests/cinema-noir-ui.test.ts`

Expected: FAIL because current colors use `#111318`, `#191c22`, and `#e45b3f`.

- [ ] **Step 3: Replace only the global visual tokens and base layers**

Set the root tokens to:

```css
:root {
  --ink: #08090d;
  --paper: #f5efe5;
  --paper-deep: #e7ddcf;
  --surface: #17181d;
  --surface-raised: #1d1f25;
  --coral: #ff6245;
  --coral-dark: #a83725;
  --sage: #879b8b;
  --muted: #aaa8a1;
  --line: rgba(245, 239, 229, 0.18);
  --line-strong: rgba(245, 239, 229, 0.38);
  --focus: #ff9a85;
  --shadow-screen: 0 28px 70px rgba(0, 0, 0, 0.42);
  --ease-cinema: cubic-bezier(.2, .8, .2, 1);
}
```

Replace the body background with one coral radial light, one narrow diagonal beam, and the existing low-opacity grain. Keep `color-scheme: dark`, the skip link, the focus ring, and the reduced-motion block. Do not add JS for visual effects.

- [ ] **Step 4: Run the focused and existing CSS tests**

Run:

```powershell
npm test -- tests/cinema-noir-ui.test.ts tests/dashboard-css.test.ts
npm run lint
```

Expected: tests and lint exit 0.

- [ ] **Step 5: Commit**

```powershell
git add app/globals.css app/layout.tsx tests/cinema-noir-ui.test.ts
git commit -m "style: establish cinema noir visual system"
```

### Task 2: Refresh navigation and authentication surfaces

**Files:**
- Create: `app/components/active-nav-link.tsx`
- Modify: `app/components/app-nav.tsx`
- Modify: `app/(auth)/auth-form.tsx`
- Modify: `app/globals.css`
- Modify: `tests/cinema-noir-ui.test.ts`

- [ ] **Step 1: Add failing navigation and auth structure assertions**

Append:

```ts
test("navigation and auth use Cinema Noir semantic classes", () => {
  const nav = readFileSync(new URL("../app/components/app-nav.tsx", import.meta.url), "utf8");
  const active = readFileSync(new URL("../app/components/active-nav-link.tsx", import.meta.url), "utf8");
  const auth = readFileSync(new URL("../app/(auth)/auth-form.tsx", import.meta.url), "utf8");
  assert.match(active, /usePathname/);
  assert.match(active, /aria-current=\{active \? "page" : undefined\}/);
  assert.match(nav, /<ActiveNavLink/);
  assert.match(auth, /className="auth-screen"/);
  assert.match(auth, /className="auth-panel"/);
  assert.doesNotMatch(auth, /violet-/);
});
```

- [ ] **Step 2: Run the test and confirm missing active navigation**

Run: `npm test -- tests/cinema-noir-ui.test.ts`

Expected: FAIL because `active-nav-link.tsx` and auth semantic classes do not exist.

- [ ] **Step 3: Implement the route-aware link**

Create:

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function ActiveNavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
  return <Link href={href} aria-current={active ? "page" : undefined}>{children}</Link>;
}
```

Use `ActiveNavLink` for authenticated application links. Keep the wordmark and auth links as normal `Link` elements. Style `[aria-current="page"]` with a coral underline and ivory text.

- [ ] **Step 4: Replace auth utility classes with semantic classes**

Use this outer structure without changing handlers or input attributes:

```tsx
<div className="auth-screen">
  <section className="auth-panel">
    <p className="auth-kicker">PRIVATE SCREENING ROOM</p>
    <h1>{registering ? "Create your account" : "Welcome back"}</h1>
    <p className="auth-intro">...</p>
    <form className="auth-form" onSubmit={handleSubmit}>...</form>
  </section>
</div>
```

Add CSS for a centered flat panel, coral primary button, outlined Google button, 44px controls, stable error area, and mobile padding. Keep every existing label, autocomplete value, validation attribute, pending guard, router navigation, and sanitized error path.

- [ ] **Step 5: Run auth and navigation checks**

Run:

```powershell
npm test -- tests/cinema-noir-ui.test.ts tests/dashboard-ui.test.ts tests/auth-ui.test.ts
npm run lint
npx tsc --noEmit
```

Expected: all commands exit 0.

- [ ] **Step 6: Commit**

```powershell
git add app/components/active-nav-link.tsx app/components/app-nav.tsx 'app/(auth)/auth-form.tsx' app/globals.css tests/cinema-noir-ui.test.ts
git commit -m "style: refresh navigation and auth screens"
```

### Task 3: Build the Spotlight + Queue dashboard

**Files:**
- Modify: `app/page.tsx`
- Modify: `app/components/anime-card.tsx`
- Modify: `app/components/progress-controls.tsx`
- Modify: `app/globals.css`
- Modify: `tests/dashboard-ui.test.ts`
- Modify: `tests/cinema-noir-ui.test.ts`

- [ ] **Step 1: Write failing composition assertions**

Append to `tests/cinema-noir-ui.test.ts`:

```ts
test("dashboard composes one spotlight and a remaining queue", () => {
  const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  const card = readFileSync(new URL("../app/components/anime-card.tsx", import.meta.url), "utf8");
  assert.match(page, /const \[spotlight, \.\.\.queue\] = watching/);
  assert.match(page, /variant="spotlight"/);
  assert.match(page, /variant="queue"/);
  assert.match(card, /variant: "spotlight" \| "queue"/);
  assert.match(card, /anime-card--\$\{variant\}/);
});
```

- [ ] **Step 2: Run the test and confirm current uniform grid fails**

Run: `npm test -- tests/cinema-noir-ui.test.ts`

Expected: FAIL because every item currently renders the same `AnimeCard`.

- [ ] **Step 3: Add the card variant**

Change the prop type to:

```ts
type AnimeCardProps = {
  anime: LibraryRow;
  index: number;
  variant: "spotlight" | "queue";
};
```

Keep the same title selection, safe cover, progress calculation, `ProgressControls`, and detail URL. Set the article class to `anime-card anime-card--${variant}` and use a heading level appropriate to the existing section.

- [ ] **Step 4: Compose Spotlight and Queue in the page**

After `listWatching`:

```ts
const [spotlight, ...queue] = watching;
```

When `spotlight` exists, render:

```tsx
<section className="screening-program" aria-labelledby="watching-title">
  <div className="section-rule">...</div>
  <AnimeCard anime={spotlight} index={0} variant="spotlight" />
  {queue.length > 0 && (
    <div className="screening-queue" aria-label="รายการที่กำลังดูถัดไป">
      {queue.map((anime, index) => (
        <AnimeCard anime={anime} index={index + 1} variant="queue" key={anime.id} />
      ))}
    </div>
  )}
</section>
```

CSS gives the spotlight a large poster/text split and shadow. Queue cards use a shorter horizontal layout on desktop and a single column below 780px. Keep all progress buttons at least 44px and prevent horizontal overflow at 375px.

- [ ] **Step 5: Run dashboard checks**

Run:

```powershell
npm test -- tests/dashboard.test.ts tests/dashboard-ui.test.ts tests/dashboard-css.test.ts tests/cinema-noir-ui.test.ts
npm run lint
npx tsc --noEmit
```

Expected: all commands exit 0.

- [ ] **Step 6: Commit**

```powershell
git add app/page.tsx app/components/anime-card.tsx app/components/progress-controls.tsx app/globals.css tests/dashboard-ui.test.ts tests/cinema-noir-ui.test.ts
git commit -m "style: add spotlight and queue dashboard"
```

### Task 4: Refresh Discover and Library poster systems

**Files:**
- Modify: `app/(app)/discover/page.tsx`
- Modify: `app/(app)/library/page.tsx`
- Modify: `app/components/discover-form.tsx`
- Modify: `app/components/library-filters.tsx`
- Modify: `app/globals.css`
- Modify: `tests/catalog-ui.test.ts`
- Modify: `tests/cinema-noir-ui.test.ts`

- [ ] **Step 1: Add failing poster and filter assertions**

Append:

```ts
test("catalog pages use cinema poster and control-strip semantics", () => {
  const discover = readFileSync(new URL("../app/(app)/discover/page.tsx", import.meta.url), "utf8");
  const library = readFileSync(new URL("../app/(app)/library/page.tsx", import.meta.url), "utf8");
  const discoverForm = readFileSync(new URL("../app/components/discover-form.tsx", import.meta.url), "utf8");
  assert.match(discover, /cinema-poster-card/);
  assert.match(library, /library-poster-card/);
  assert.match(discoverForm, /catalog-control-strip/);
});
```

- [ ] **Step 2: Run the focused test and confirm missing semantics**

Run: `npm test -- tests/cinema-noir-ui.test.ts tests/catalog-ui.test.ts`

Expected: FAIL on the new class assertions.

- [ ] **Step 3: Update catalog markup without changing query behavior**

Rename the Discover result article class to `cinema-poster-card`, retain `AddAnimeButton`, safe `Image`, metadata, stable keys, and animation index. Rename Library cards to `library-poster-card`, retaining owner-only score and progress.

Add `catalog-control-strip` alongside existing form classes:

```tsx
<form className="catalog-form catalog-control-strip" method="get" action="/discover">
```

and:

```tsx
<form className="catalog-form catalog-control-strip library-filter-form" method="get" action="/library">
```

CSS uses 4 poster columns at desktop, 2 below 900px, and 1 below 520px only when text and controls would otherwise overflow. Keep image aspect ratio 2:3, visible labels, native controls, correction links, and empty/error states.

- [ ] **Step 4: Run catalog checks**

Run:

```powershell
npm test -- tests/catalog-filters.test.ts tests/catalog-ui.test.ts tests/cinema-noir-ui.test.ts
npm run lint
npx tsc --noEmit
```

Expected: all commands exit 0.

- [ ] **Step 5: Commit**

```powershell
git add 'app/(app)/discover/page.tsx' 'app/(app)/library/page.tsx' app/components/discover-form.tsx app/components/library-filters.tsx app/globals.css tests/catalog-ui.test.ts tests/cinema-noir-ui.test.ts
git commit -m "style: refresh catalog poster layouts"
```

### Task 5: Refresh detail and profile control surfaces

**Files:**
- Modify: `app/(app)/anime/[id]/page.tsx`
- Modify: `app/(app)/profile/page.tsx`
- Modify: `app/components/progress-form.tsx`
- Modify: `app/components/status-form.tsx`
- Modify: `app/components/rating-form.tsx`
- Modify: `app/components/note-form.tsx`
- Modify: `app/components/profile-form.tsx`
- Modify: `app/components/google-link-button.tsx`
- Modify: `app/globals.css`
- Modify: `tests/detail-profile-ui.test.ts`
- Modify: `tests/cinema-noir-ui.test.ts`

- [ ] **Step 1: Write failing control-console assertions**

Append:

```ts
test("detail and profile use Cinema Noir control surfaces", () => {
  const detail = readFileSync(new URL("../app/(app)/anime/[id]/page.tsx", import.meta.url), "utf8");
  const profile = readFileSync(new URL("../app/(app)/profile/page.tsx", import.meta.url), "utf8");
  assert.match(detail, /className="detail-control-console"/);
  assert.match(profile, /className="profile-account-grid"/);
  assert.doesNotMatch(detail, /generateMetadata/);
});
```

- [ ] **Step 2: Run the test and confirm missing layout classes**

Run: `npm test -- tests/cinema-noir-ui.test.ts tests/detail-profile-ui.test.ts`

Expected: FAIL on `detail-control-console` and `profile-account-grid`.

- [ ] **Step 3: Update detail and profile composition**

Add `detail-control-console` to the existing editor section and preserve all four form components. Add `profile-account-grid` around the existing profile and login-method panels. Do not move the private note into metadata, a URL, a shared component, or a public response.

CSS sets a poster/title split on desktop, one-column detail on mobile, a three-column control console collapsing to one, and a quiet two-panel profile grid collapsing below 780px. Every input, select, textarea, and button keeps a 44px minimum, focus ring, pending state, live feedback, and existing validation.

- [ ] **Step 4: Run privacy and UI checks**

Run:

```powershell
npm test -- tests/detail-profile.test.ts tests/detail-profile-ui.test.ts tests/cinema-noir-ui.test.ts
npm run lint
npx tsc --noEmit
```

Expected: all commands exit 0.

- [ ] **Step 5: Commit**

```powershell
git add 'app/(app)/anime/[id]/page.tsx' 'app/(app)/profile/page.tsx' app/components/progress-form.tsx app/components/status-form.tsx app/components/rating-form.tsx app/components/note-form.tsx app/components/profile-form.tsx app/components/google-link-button.tsx app/globals.css tests/detail-profile-ui.test.ts tests/cinema-noir-ui.test.ts
git commit -m "style: refresh detail and profile surfaces"
```

### Task 6: Run whole-app browser polish and verification

**Files:**
- Modify if a verified issue requires it: `app/globals.css`
- Modify if a verified issue requires it: affected presentation component
- Test: `tests/cinema-noir-ui.test.ts`

- [ ] **Step 1: Run the complete automated verification**

Run:

```powershell
npm test
npm run lint
npx tsc --noEmit
npm run build
```

Expected: all tests pass and each command exits 0.

- [ ] **Step 2: Start a disposable local QA database and server**

Run:

```powershell
$env:DATABASE_PATH='./data/ui-qa.sqlite'
$env:BETTER_AUTH_URL='http://localhost:3100'
$env:BETTER_AUTH_SECRET='ui-qa-secret-0123456789-abcdefghijklmnopqrstuvwxyz'
npm run db:migrate
npm run dev -- -p 3100
```

Expected: Next reports ready at `http://localhost:3100`.

- [ ] **Step 3: Verify real flows in the in-app browser**

Check these routes and actions:

```text
/register  create a QA account and redirect to /
/          empty state, Spotlight + Queue after WATCHING items exist
/discover  filters, poster grid, add one anime
/library   filters, poster cards, owner-only score
/anime/:id episode, status, rating, and private note actions
/profile   profile form and Google-link gating
/login     sign-out and sign-in redirect
```

At desktop, 768px, and 375px verify no horizontal overflow, one `h1`, visible keyboard focus, 44px controls, readable contrast, reduced-motion behavior, and no new console errors or warnings.

- [ ] **Step 4: Fix only browser-confirmed presentation defects**

For each defect, first add one focused assertion to `tests/cinema-noir-ui.test.ts`, run it red, make the smallest CSS or markup fix, then rerun it green. Do not alter repositories, actions, auth configuration, or database schema.

- [ ] **Step 5: Run final checks and commit any polish**

```powershell
npm test
npm run lint
npx tsc --noEmit
npm run build
git diff --check
git status --short
```

Expected: all checks exit 0 and the worktree is clean after the commit.

If Step 4 changed files:

```powershell
git add app tests/cinema-noir-ui.test.ts
git commit -m "style: polish cinema noir responsive UI"
```

If Step 4 found no defects, create no commit.

## Completion check

- All pages use the same Cinema Noir tokens and component language.
- Dashboard renders one Spotlight and the remaining Queue without changing data or actions.
- Discover and Library use poster-first layouts with existing filters and privacy boundaries.
- Detail and Profile retain all validation, ownership, action feedback, and private-note protections.
- Desktop, tablet, and 375px mobile have no horizontal overflow.
- Focus, touch targets, contrast, reduced motion, tests, lint, TypeScript, build, and browser QA pass.
- No new dependency appears in `package.json` or `package-lock.json`.
