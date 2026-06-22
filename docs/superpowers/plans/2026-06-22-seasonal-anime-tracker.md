# Seasonal Anime Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a multi-user seasonal anime tracker with AniList discovery, episode progress, public aggregate ratings, and private notes.

**Architecture:** Keep one Next.js App Router process and one SQLite database on a persistent volume. Better Auth owns users, linked Google/credential accounts, and sessions; small server-only modules own AniList access and anime-library queries. Server Components read data directly, while Server Actions handle authenticated mutations.

**Tech Stack:** Next.js 16.2.9, React 19.2.4, TypeScript 5, Tailwind CSS 4, Better Auth, better-sqlite3, Node test runner through tsx, AniList GraphQL API.

---

## File map

- `lib/db.ts`: one SQLite connection, WAL mode, transactions.
- `lib/auth.ts`, `lib/auth-client.ts`: server and browser auth entry points.
- `lib/session.ts`: require the current user in Server Actions and private pages.
- `lib/anilist.ts`: typed AniList search and detail requests.
- `lib/anime.ts`: validation and rating calculations without framework dependencies.
- `lib/library.ts`: SQLite reads and writes for anime and user libraries.
- `app/actions/*.ts`: authenticated mutations grouped by user intent.
- `app/(auth)/*`: login and registration UI.
- `app/(app)/*`: dashboard, discover, library, anime detail, profile.
- `app/api/auth/[...all]/route.ts`: Better Auth HTTP handler.
- `scripts/migrate.mjs`: idempotent application schema migration.
- `tests/*.test.ts`: narrow behavior tests for validation, authorization queries, aggregates, duplicates, and AniList failure isolation.

Do not create a separate API server, repository interface, service container, client state store, or component library.

### Task 1: Install the minimum runtime and test dependencies

**Files:**
- Modify: `package.json`
- Modify: `.gitignore`
- Create: `.env.example`

- [ ] **Step 1: Read the bundled Next.js guidance before changing application code**

Run:

```powershell
Get-Content -Raw node_modules/next/dist/docs/01-app/02-guides/authentication.md
Get-Content -Raw node_modules/next/dist/docs/01-app/01-getting-started/07-updating-data.md
```

Expected: both files explain authorization checks inside Server Actions and current mutation APIs. If the second path changed, locate it with `rg --files node_modules/next/dist/docs/01-app | rg 'mutat|updat'` and read the matching guide.

- [ ] **Step 2: Install dependencies**

Run:

```powershell
npm install better-auth better-sqlite3
npm install -D @types/better-sqlite3 tsx
```

Expected: npm exits 0 and updates `package.json` plus `package-lock.json`.

- [ ] **Step 3: Add scripts and local-data ignores**

Set these scripts in `package.json`:

```json
{
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint",
    "test": "tsx --test tests/**/*.test.ts",
    "db:migrate": "node scripts/migrate.mjs"
  }
}
```

Append to `.gitignore`:

```gitignore
.env
.env.local
data/
*.sqlite
*.sqlite-shm
*.sqlite-wal
```

Create `.env.example`:

```dotenv
DATABASE_PATH=./data/anime.sqlite
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

- [ ] **Step 4: Verify the baseline**

Run: `npm run lint`

Expected: exit 0.

- [ ] **Step 5: Commit**

```powershell
git add package.json package-lock.json .gitignore .env.example
git commit -m "chore: add auth sqlite and test dependencies"
```

### Task 2: Create and migrate the SQLite application schema

**Files:**
- Create: `scripts/migrate.mjs`
- Create: `lib/db.ts`
- Create: `tests/migration.test.ts`

- [ ] **Step 1: Write the failing migration test**

Create `tests/migration.test.ts`:

```ts
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";

test("migration creates anime and user_anime constraints", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "anime-db-"));
  const file = path.join(dir, "test.sqlite");
  execFileSync(process.execPath, ["scripts/migrate.mjs"], {
    cwd: process.cwd(), env: { ...process.env, DATABASE_PATH: file },
  });
  const db = new Database(file);
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[];
  assert.ok(tables.some(({ name }) => name === "anime"));
  assert.ok(tables.some(({ name }) => name === "user_anime"));
  assert.throws(() => db.prepare(`INSERT INTO user_anime
    (id,user_id,anime_id,status,current_episode,score,created_at,updated_at)
    VALUES ('x','u','a','WATCHING',-1,NULL,0,0)`).run());
  db.close();
  rmSync(dir, { recursive: true });
});
```

- [ ] **Step 2: Run the test and confirm the missing migration failure**

Run: `npm test -- tests/migration.test.ts`

Expected: FAIL because `scripts/migrate.mjs` does not exist.

- [ ] **Step 3: Implement the idempotent migration**

Create `scripts/migrate.mjs`:

```js
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";

const file = process.env.DATABASE_PATH ?? "./data/anime.sqlite";
mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
const db = new Database(file);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
  CREATE TABLE IF NOT EXISTS anime (
    id TEXT PRIMARY KEY,
    anilist_id INTEGER NOT NULL UNIQUE,
    title_romaji TEXT NOT NULL,
    title_english TEXT,
    title_native TEXT,
    cover_image_url TEXT,
    total_episodes INTEGER,
    season TEXT,
    season_year INTEGER,
    format TEXT,
    airing_status TEXT,
    synced_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS user_anime (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    anime_id TEXT NOT NULL REFERENCES anime(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK(status IN ('PLANNING','WATCHING','COMPLETED','ON_HOLD','DROPPED')),
    current_episode INTEGER NOT NULL DEFAULT 0 CHECK(current_episode >= 0),
    score INTEGER CHECK(score BETWEEN 1 AND 10),
    private_note TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE(user_id, anime_id)
  );
  CREATE INDEX IF NOT EXISTS user_anime_user_status ON user_anime(user_id, status);
`);
db.close();
```

Create `lib/db.ts`:

```ts
import "server-only";
import Database from "better-sqlite3";

const globalDb = globalThis as typeof globalThis & { animeDb?: Database.Database };
export const db = globalDb.animeDb ?? new Database(process.env.DATABASE_PATH ?? "./data/anime.sqlite");
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
if (process.env.NODE_ENV !== "production") globalDb.animeDb = db;
```

- [ ] **Step 4: Run migration twice and test**

Run:

```powershell
npm run db:migrate
npm run db:migrate
npm test -- tests/migration.test.ts
```

Expected: all three commands exit 0 and the test passes.

- [ ] **Step 5: Commit**

```powershell
git add scripts/migrate.mjs lib/db.ts tests/migration.test.ts
git commit -m "feat: add sqlite anime schema"
```

### Task 3: Add domain validation and rating aggregation

**Files:**
- Create: `lib/anime.ts`
- Create: `tests/anime.test.ts`

- [ ] **Step 1: Write failing behavior tests**

Create `tests/anime.test.ts`:

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { ratingSummary, validateProgress } from "../lib/anime";

test("episode progress accepts bounds and rejects invalid values", () => {
  assert.equal(validateProgress(0, 12), 0);
  assert.equal(validateProgress(12, 12), 12);
  assert.throws(() => validateProgress(-1, 12), /episode/i);
  assert.throws(() => validateProgress(13, 12), /episode/i);
  assert.throws(() => validateProgress(1.5, null), /episode/i);
});

test("rating summary ignores null scores", () => {
  assert.deepEqual(ratingSummary([10, 8, null]), { average: 9, count: 2 });
  assert.deepEqual(ratingSummary([null]), { average: null, count: 0 });
});
```

- [ ] **Step 2: Run the tests and confirm missing exports**

Run: `npm test -- tests/anime.test.ts`

Expected: FAIL because `lib/anime.ts` does not exist.

- [ ] **Step 3: Implement only the tested rules**

Create `lib/anime.ts`:

```ts
export const statuses = ["PLANNING", "WATCHING", "COMPLETED", "ON_HOLD", "DROPPED"] as const;
export type WatchStatus = (typeof statuses)[number];

export function validateProgress(value: number, total: number | null) {
  if (!Number.isInteger(value) || value < 0 || (total !== null && value > total)) {
    throw new Error("Episode is outside the allowed range");
  }
  return value;
}

export function validateScore(value: number | null) {
  if (value !== null && (!Number.isInteger(value) || value < 1 || value > 10)) {
    throw new Error("Score must be an integer from 1 to 10");
  }
  return value;
}

export function ratingSummary(scores: Array<number | null>) {
  const rated = scores.filter((score): score is number => score !== null);
  return { average: rated.length ? rated.reduce((sum, score) => sum + score, 0) / rated.length : null, count: rated.length };
}
```

- [ ] **Step 4: Run the test**

Run: `npm test -- tests/anime.test.ts`

Expected: 2 tests pass.

- [ ] **Step 5: Commit**

```powershell
git add lib/anime.ts tests/anime.test.ts
git commit -m "feat: validate anime progress and ratings"
```

### Task 4: Configure Better Auth and both login methods

**Files:**
- Create: `lib/auth.ts`
- Create: `lib/auth-client.ts`
- Create: `lib/session.ts`
- Create: `app/api/auth/[...all]/route.ts`
- Create: `app/(auth)/login/page.tsx`
- Create: `app/(auth)/register/page.tsx`

- [ ] **Step 1: Configure the server and browser clients**

Create `lib/auth.ts`:

```ts
import "server-only";
import Database from "better-sqlite3";
import { betterAuth } from "better-auth";

export const auth = betterAuth({
  database: new Database(process.env.DATABASE_PATH ?? "./data/anime.sqlite"),
  emailAndPassword: { enabled: true },
  account: { accountLinking: { enabled: true, trustedProviders: ["google"] } },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
  },
});
```

Create `lib/auth-client.ts`:

```ts
"use client";
import { createAuthClient } from "better-auth/react";
export const authClient = createAuthClient();
```

Create `lib/session.ts`:

```ts
import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";

export async function requireUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  return session.user;
}
```

- [ ] **Step 2: Add the auth route**

Create `app/api/auth/[...all]/route.ts`:

```ts
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
export const { GET, POST } = toNextJsHandler(auth);
```

- [ ] **Step 3: Generate Better Auth tables**

Create `.env.local` with real local values, including a secret from:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Run: `npx @better-auth/cli migrate`

Expected: the CLI creates Better Auth's user, session, account, and verification tables in `DATABASE_PATH`.

- [ ] **Step 4: Build login and registration forms**

Both pages must be Client Components. The login form calls `authClient.signIn.email({ email, password, callbackURL: "/" })`; registration calls `authClient.signUp.email({ name, email, password, callbackURL: "/" })`. Both pages include this Google button:

```tsx
<button type="button" onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/" })}>
  Continue with Google
</button>
```

Render the returned `error.message` beside the form and disable submit while the request runs. Use native `type="email"`, `minLength={8}`, `required`, labels, and visible focus styles.

- [ ] **Step 5: Verify auth routes and production build**

Run:

```powershell
npm run lint
npm run build
```

Expected: both exit 0. Manually register, sign out, sign in, and confirm Google reaches Google's consent page with the configured callback URL.

- [ ] **Step 6: Commit**

```powershell
git add lib/auth.ts lib/auth-client.ts lib/session.ts app/api/auth 'app/(auth)'
git commit -m "feat: add email and google authentication"
```

### Task 5: Implement the AniList server client

**Files:**
- Create: `lib/anilist.ts`
- Create: `tests/anilist.test.ts`

- [ ] **Step 1: Write a failing response-mapping test**

Create `tests/anilist.test.ts`:

```ts
import assert from "node:assert/strict";
import test from "node:test";
import { searchAnime } from "../lib/anilist";

test("maps AniList media to a snapshot", async () => {
  const fakeFetch = async () => new Response(JSON.stringify({ data: { Page: { media: [{
    id: 154587, title: { romaji: "Sousou no Frieren", english: "Frieren", native: "葬送のフリーレン" },
    coverImage: { large: "https://img.example/frieren.jpg" }, episodes: 28,
    season: "FALL", seasonYear: 2023, format: "TV", status: "FINISHED",
  }] } } }), { status: 200 });
  const [anime] = await searchAnime(
    { search: "Frieren", season: "FALL", seasonYear: 2023 }, fakeFetch as typeof fetch,
  );
  assert.deepEqual(anime, {
    anilistId: 154587, titleRomaji: "Sousou no Frieren", titleEnglish: "Frieren",
    titleNative: "葬送のフリーレン", coverImageUrl: "https://img.example/frieren.jpg",
    totalEpisodes: 28, season: "FALL", seasonYear: 2023, format: "TV", airingStatus: "FINISHED",
  });
});

test("turns rate limits into a stable error", async () => {
  const fakeFetch = async () => new Response(null, { status: 429 });
  await assert.rejects(searchAnime({ search: "Frieren" }, fakeFetch as typeof fetch), /AniList unavailable/);
});
```

- [ ] **Step 2: Run the test and confirm failure**

Run: `npm test -- tests/anilist.test.ts`

Expected: FAIL because `lib/anilist.ts` does not exist.

- [ ] **Step 3: Implement one GraphQL request function**

Create `lib/anilist.ts` with:

```ts
export type AnimeSnapshot = {
  anilistId: number; titleRomaji: string; titleEnglish: string | null; titleNative: string | null;
  coverImageUrl: string | null; totalEpisodes: number | null; season: string | null;
  seasonYear: number | null; format: string | null; airingStatus: string | null;
};

const query = `query($search:String,$season:MediaSeason,$seasonYear:Int){Page(perPage:24){media(type:ANIME,search:$search,season:$season,seasonYear:$seasonYear){id title{romaji english native} coverImage{large} episodes season seasonYear format status}}}`;

type AniListMedia = {
  id: number;
  title: { romaji: string; english: string | null; native: string | null };
  coverImage: { large: string } | null;
  episodes: number | null;
  season: string | null;
  seasonYear: number | null;
  format: string | null;
  status: string | null;
};

export async function searchAnime(
  variables: { search?: string; season?: string; seasonYear?: number },
  fetcher: typeof fetch = fetch,
): Promise<AnimeSnapshot[]> {
  const response = await fetcher("https://graphql.anilist.co", {
    method: "POST", headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("AniList unavailable");
  const body = await response.json() as { data?: { Page?: { media?: AniListMedia[] } } };
  if (!body?.data?.Page?.media) throw new Error("AniList unavailable");
  return body.data.Page.media.map((item) => ({
    anilistId: item.id, titleRomaji: item.title.romaji, titleEnglish: item.title.english,
    titleNative: item.title.native, coverImageUrl: item.coverImage?.large ?? null,
    totalEpisodes: item.episodes, season: item.season, seasonYear: item.seasonYear,
    format: item.format, airingStatus: item.status,
  }));
}
```

- [ ] **Step 4: Run tests**

Run: `npm test -- tests/anilist.test.ts`

Expected: both tests pass without calling the internet.

- [ ] **Step 5: Commit**

```powershell
git add lib/anilist.ts tests/anilist.test.ts
git commit -m "feat: search seasonal anime through anilist"
```

### Task 6: Add library queries and authenticated mutations

**Files:**
- Create: `lib/library.ts`
- Create: `app/actions/library.ts`
- Create: `tests/library.test.ts`

- [ ] **Step 1: Write failing repository tests against a temporary SQLite file**

Cover these cases with real SQL:

```ts
await addAnime(db, "user-a", snapshot);
await addAnime(db, "user-a", snapshot);
assert.equal(listLibrary(db, "user-a").length, 1);
assert.throws(() => updateProgress(db, "user-b", itemId, 3));
assert.deepEqual(getRatingAggregate(db, animeId), { average: 9, count: 2 });
```

Seed two rated rows and one null score for the aggregate assertion. The ownership failure must use an update query constrained by both `id` and `user_id`.

- [ ] **Step 2: Run the test and confirm missing repository functions**

Run: `npm test -- tests/library.test.ts`

Expected: FAIL because `lib/library.ts` does not exist.

- [ ] **Step 3: Implement direct SQL operations**

Export these functions from `lib/library.ts`:

```ts
addAnime(database, userId, snapshot)
listWatching(database, userId)
listLibrary(database, userId, filters?)
getAnimeDetail(database, userId, animeId)
updateProgress(database, userId, userAnimeId, episode)
updateStatus(database, userId, userAnimeId, status)
updateScore(database, userId, userAnimeId, score)
updatePrivateNote(database, userId, userAnimeId, note)
getRatingAggregate(database, animeId)
```

`addAnime` must run one transaction: `INSERT ... ON CONFLICT(anilist_id) DO UPDATE SET ...`, read the anime ID, then `INSERT ... ON CONFLICT(user_id,anime_id) DO NOTHING`. Generate IDs with `crypto.randomUUID()` and timestamps with `Date.now()`.

Every update must include `WHERE id = ? AND user_id = ?`; throw `Not found` when `changes !== 1`. Call `validateProgress`, `validateScore`, and check `statuses.includes(status)` before executing SQL. `getRatingAggregate` must select only `AVG(score) AS average, COUNT(score) AS count`.

- [ ] **Step 4: Add thin Server Actions**

Create `app/actions/library.ts` with `"use server"`. Each action must:

1. call `requireUser()`;
2. parse primitive values from `FormData`;
3. call one `lib/library.ts` function with `db` and `user.id`;
4. call `revalidatePath()` for `/`, `/library`, and the affected `/anime/{id}` page;
5. return `{ error: string }` for validation errors without returning SQL details.

- [ ] **Step 5: Run repository tests and static checks**

Run:

```powershell
npm test -- tests/library.test.ts
npm run lint
npm run build
```

Expected: all commands exit 0.

- [ ] **Step 6: Commit**

```powershell
git add lib/library.ts app/actions/library.ts tests/library.test.ts
git commit -m "feat: add private anime library operations"
```

### Task 7: Build the authenticated application shell and dashboard

**Files:**
- Modify: `app/layout.tsx`
- Modify: `app/globals.css`
- Replace: `app/page.tsx`
- Create: `app/components/app-nav.tsx`
- Create: `app/components/anime-card.tsx`
- Create: `app/actions/account.ts`

- [ ] **Step 1: Replace starter metadata and navigation**

Set metadata title to `Seasonal Anime Tracker`. The navigation contains Dashboard, Discover, Library, Profile, and a sign-out form. Render the authenticated links only after `auth.api.getSession({ headers: await headers() })` returns a session.

- [ ] **Step 2: Build the dashboard as a Server Component**

`app/page.tsx` calls `requireUser()` and `listWatching(db, user.id)`. Render an empty-state link to `/discover` when no rows exist. Otherwise render `AnimeCard` items with cover, title, `currentEpisode / totalEpisodes`, detail link, and two forms bound to the progress action for decrement and increment.

Disable decrement at 0 and increment when `currentEpisode === totalEpisodes`. Each image needs the anime title as alt text; each progress button needs an `aria-label` that includes the title.

- [ ] **Step 3: Keep styling in existing Tailwind CSS**

Use one centered `max-w-6xl` shell, CSS grid cards, minimum 44px controls, visible focus rings, and color contrast that remains readable in light and dark system themes. Do not add a UI dependency.

- [ ] **Step 4: Verify keyboard and responsive behavior**

Run: `npm run dev`

Expected: at 375px and 1280px widths, cards do not overflow; Tab reaches every navigation and progress control; focus remains visible.

- [ ] **Step 5: Commit**

```powershell
git add app/layout.tsx app/globals.css app/page.tsx app/components app/actions/account.ts
git commit -m "feat: add authenticated watching dashboard"
```

### Task 8: Build Discover and My Library

**Files:**
- Create: `app/(app)/discover/page.tsx`
- Create: `app/(app)/library/page.tsx`
- Create: `app/components/discover-form.tsx`
- Create: `app/components/library-filters.tsx`

- [ ] **Step 1: Build server-rendered Discover search**

Read `search`, `season`, and `year` from async `searchParams`. Default year to the current year and derive the current AniList season from month: Winter January-March, Spring April-June, Summer July-September, Fall October-December. Call `searchAnime` only after validating year as an integer and season against the four allowed values.

Catch `AniList unavailable` and render `AniList is unavailable. Your saved library still works.` Each result has a form that posts the snapshot fields to `addAnimeAction`; validate the snapshot again inside the action before writing.

- [ ] **Step 2: Build Library filters with URL search parameters**

Read `status`, `season`, and `year`; pass validated values into `listLibrary`. Render all user rows when filters are absent. Each card links to `/anime/{animeId}` and displays status, progress, and the user's own score.

- [ ] **Step 3: Verify degraded AniList behavior**

Temporarily change the AniList URL to an unused localhost port, open `/discover`, and confirm the error message appears. Open `/library`, change an existing status, and confirm the mutation still succeeds. Restore the URL.

- [ ] **Step 4: Run checks and commit**

```powershell
npm test
npm run lint
npm run build
git add 'app/(app)/discover' 'app/(app)/library' app/components/discover-form.tsx app/components/library-filters.tsx
git commit -m "feat: add anime discovery and library filters"
```

Expected: tests, lint, and build pass before the commit.

### Task 9: Build anime detail, private notes, ratings, and profile

**Files:**
- Create: `app/(app)/anime/[id]/page.tsx`
- Create: `app/components/progress-form.tsx`
- Create: `app/components/rating-form.tsx`
- Create: `app/components/note-form.tsx`
- Create: `app/(app)/profile/page.tsx`

- [ ] **Step 1: Build the private detail query page**

Await `params`, call `requireUser()`, and call `getAnimeDetail(db, user.id, params.id)`. Use `notFound()` when the user has not added the anime. Render snapshot fields, private progress/status controls, personal score, aggregate average/count, and private note.

- [ ] **Step 2: Build native forms**

Use `<input type="number" min="0" max={totalEpisodes ?? undefined} step="1">` for episode, `<select>` for status, `<select>` with blank plus 1-10 for rating, and `<textarea maxLength={10000}>` for note. Each form includes the hidden `userAnimeId` and submits to its specific Server Action.

After saving a note, render only a neutral `Saved` status. Never place note text in logs, query strings, page metadata, or aggregate queries.

- [ ] **Step 3: Build the profile page**

Show current email read-only. Allow `displayName` between 1 and 80 characters and `imageUrl` as blank or an `https:` URL. The profile action updates Better Auth's user through its server API and revalidates `/profile` plus `/`.

- [ ] **Step 4: Manually verify account isolation**

Create users A and B. Add the same anime for both. Save different notes and scores. Confirm each user sees only their own note and score while both see the same average and count of 2. Paste user A's detail URL while signed in as B; B may see the anime only through B's own `UserAnime` row.

- [ ] **Step 5: Run checks and commit**

```powershell
npm test
npm run lint
npm run build
git add 'app/(app)/anime' 'app/(app)/profile' app/components/progress-form.tsx app/components/rating-form.tsx app/components/note-form.tsx
git commit -m "feat: add anime notes ratings and profile"
```

Expected: all automated checks pass before the commit.

### Task 10: Add deployment, backup, and restore checks

**Files:**
- Create: `Dockerfile`
- Create: `scripts/backup.ps1`
- Modify: `README.md`

- [ ] **Step 1: Create one-process production image**

Use a two-stage Node 20 Dockerfile. The build stage runs `npm ci` and `npm run build`; the runtime stage copies `.next`, `public`, `node_modules`, `package.json`, and `scripts`, exposes 3000, then runs `npm run db:migrate` before `npm start`. Declare `/data` as the database mount and set `DATABASE_PATH=/data/anime.sqlite`.

- [ ] **Step 2: Add a consistent SQLite backup script**

Create `scripts/backup.ps1`:

```powershell
param(
  [string]$Database = $env:DATABASE_PATH,
  [string]$Destination = "/backups"
)
$ErrorActionPreference = "Stop"
if (-not $Database) { throw "DATABASE_PATH is required" }
New-Item -ItemType Directory -Force $Destination | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
sqlite3 $Database ".backup '$Destination/anime-$stamp.sqlite'"
```

Document a daily cron or platform scheduler command and retention outside the application volume.

- [ ] **Step 3: Document exact setup and restore commands**

README must cover environment variables, Google callback URL `/api/auth/callback/google`, `npm run db:migrate`, local start, Docker volume mount, backup scheduling, and this restore sequence:

```powershell
Copy-Item /backups/anime-YYYYMMDD-HHMMSS.sqlite /data/anime.sqlite
npm run db:migrate
```

Use an actual backup filename produced during the restore drill in the operator's command; the filename pattern in documentation explains selection and is not copied literally.

- [ ] **Step 4: Run a restore drill**

Create a record, back up the database, stop the app, move the live database aside, restore the backup, start the app, and confirm the record exists. Keep the restored database and delete only the temporary moved copy after verification.

- [ ] **Step 5: Final verification**

Run:

```powershell
npm test
npm run lint
npm run build
git status --short
```

Expected: tests, lint, and build exit 0. `git status --short` lists no files from this implementation.

- [ ] **Step 6: Commit**

```powershell
git add Dockerfile scripts/backup.ps1 README.md
git commit -m "docs: add single-server deployment and backups"
```

## Completion check

- Email/password and Google authentication both work.
- Server-side ownership checks protect progress, score, note, and profile mutations.
- AniList search failure does not affect saved-library reads or writes.
- Duplicate anime and duplicate per-user entries are blocked by database constraints.
- Rating responses contain only average and count.
- SQLite persists through a server restart and restores from an off-volume backup.
- Mobile, desktop, keyboard, tests, lint, and production build pass.

Deferred by design: comments, follows, feeds, notifications, recommendations, admin tools, password-reset email, email verification, imports, exports, rich text, attachments, edit history, offline mode, mobile apps, and multi-instance deployment.
