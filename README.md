# Seasonal Anime Tracker

A private anime library built with Next.js 16, Better Auth, AniList, and SQLite. The supported production shape is one long-running Next.js process with one persistent disk. Run exactly one replica: SQLite on a local volume is not a horizontally shared database.

## Local setup

Install dependencies and create the environment file:

```sh
npm ci
cp .env.example .env.local
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Put the generated value in `BETTER_AUTH_SECRET`. Set `BETTER_AUTH_URL=http://localhost:3000`, then initialize and run the app:

```sh
npm run db:migrate
npm run dev
```

Email/password auth works without Google credentials. To enable Google, create an OAuth web client, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and register this exact redirect URI:

```text
http://localhost:3000/api/auth/callback/google
```

Use the deployed HTTPS origin instead of localhost in production. Google OAuth requires an origin and callback registered for each deployed URL; it cannot be expected to work on arbitrary preview domains. The application also deliberately prevents implicit Google account linking, so linking is initiated by a signed-in user.

## Single-server deployment

Use a small VPS or a platform such as Railway that supports a persistent volume. Mount that volume at `/data`, keep `DATABASE_PATH=/data/anime.sqlite`, and configure exactly one service replica. The container migrates the database before starting the single Next.js process.

Build the image without secrets or OAuth values:

```sh
docker build -t seasonal-anime-tracker .
```

Run it with secrets supplied only at runtime:

```sh
docker volume create anime-data
docker run --name anime-tracker --restart unless-stopped \
  -p 3000:3000 \
  -v anime-data:/data \
  -e BETTER_AUTH_URL=https://anime.example.com \
  -e BETTER_AUTH_SECRET=replace-with-generated-32-byte-secret \
  -e GOOGLE_CLIENT_ID=optional-google-client-id \
  -e GOOGLE_CLIENT_SECRET=optional-google-client-secret \
  seasonal-anime-tracker
```

Terminate TLS and apply normal request limits at a reverse proxy. On Railway, use the same environment variables, mount persistent storage at `/data`, and set replicas to `1`.

Better Auth is pinned to `1.6.20`, and `scripts/migrate.mjs` contains the schema reviewed for that version. Do not upgrade Better Auth until its schema changes have been reviewed and shipped as a reproducible, versioned migration.

## Backups

`npm run db:backup` uses SQLite's online backup API, so it can safely snapshot the live WAL database. It never overwrites or removes the live database. `DATABASE_PATH` selects the source; `BACKUP_DIR` selects the destination. Both can instead be passed as the first and second arguments:

```sh
DATABASE_PATH=/data/anime.sqlite BACKUP_DIR=/mnt/offsite/anime npm run db:backup
npm run db:backup -- /data/anime.sqlite /mnt/offsite/anime
```

The command creates a timestamped `.sqlite` file and prints its full path. Schedule it daily with cron or the platform scheduler, writing to a separately mounted off-volume filesystem that is subsequently copied to object storage. Keeping 7 daily, 4 weekly, and 6 monthly backups is a reasonable starting policy; adjust it to your recovery requirements and periodically test restores.

Example daily cron entry:

```cron
15 3 * * * cd /srv/seasonal-anime-tracker && DATABASE_PATH=/data/anime.sqlite BACKUP_DIR=/mnt/offsite/anime npm run db:backup
```

### Restore

1. Stop the application so no process has the live database open.
2. Choose and verify an actual timestamped backup from off-volume storage.
3. Preserve the current `/data/anime.sqlite` separately, then copy the chosen backup to `/data/anime.sqlite`. This destructive operator step is intentionally not automated.
4. Run `DATABASE_PATH=/data/anime.sqlite npm run db:migrate`.
5. Start the application and verify sign-in, library data, and a normal read/write operation.

## Checks

```sh
npm test
npm run lint
npx tsc --noEmit
npm run build
```

`npm run build` intentionally succeeds without production secrets. A running production server still requires a valid absolute `BETTER_AUTH_URL` and a `BETTER_AUTH_SECRET` of at least 32 characters.
