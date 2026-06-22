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

Use a small VPS or a platform such as Railway that supports persistent volumes. The image declares `/data` and `/backups` as volumes owned by UID/GID `1001`; mount persistent storage at both paths, keep `DATABASE_PATH=/data/anime.sqlite`, and configure exactly one service replica. The container migrates the database before starting the single Next.js process.

Build the image without secrets or OAuth values:

```sh
docker build -t seasonal-anime-tracker .
```

Run it with secrets supplied only at runtime:

```sh
docker volume create anime-data
docker volume create anime-backups
docker run --name anime-tracker --restart unless-stopped \
  -p 3000:3000 \
  -v anime-data:/data \
  -v anime-backups:/backups \
  -e BETTER_AUTH_URL=https://anime.example.com \
  -e BETTER_AUTH_SECRET=replace-with-generated-32-byte-secret \
  -e GOOGLE_CLIENT_ID=optional-google-client-id \
  -e GOOGLE_CLIENT_SECRET=optional-google-client-secret \
  seasonal-anime-tracker
```

For a VPS bind mount, prepare the host directory for the image's non-root UID/GID before starting it:

```sh
sudo install -d -m 0700 -o 1001 -g 1001 /srv/anime-tracker/data
sudo install -d -m 0700 -o 1001 -g 1001 /srv/anime-tracker/backups
docker run --name anime-tracker --restart unless-stopped \
  -p 3000:3000 \
  -v /srv/anime-tracker/data:/data \
  -v /srv/anime-tracker/backups:/backups \
  -e BETTER_AUTH_URL=https://anime.example.com \
  -e BETTER_AUTH_SECRET=replace-with-generated-32-byte-secret \
  seasonal-anime-tracker
```

Terminate TLS and apply normal request limits at a reverse proxy.

On Railway, use the same environment variables, attach the persistent volume at `/data`, and set replicas to `1`. Configure `/backups` as a durable, off-volume export target outside the `/data` failure domain; it must not silently fall back to ephemeral storage. Primary backups must leave the `/data` volume's failure domain, normally through a separate persistent volume followed by object-storage export. Before accepting traffic, open the service shell and verify the mounted data volume as the application user:

```sh
id # must report uid=1001 gid=1001
test -w /data
touch /data/.write-test && rm /data/.write-test
```

If that fails, stop the service and run a one-off bootstrap container from the same image as root with `install -d -m 0700 -o 1001 -g 1001 /data`, then restart the normal non-root service and repeat the write test. Do not work around volume ownership by running the application as root.

Better Auth is pinned to `1.6.20`, and `scripts/migrate.mjs` contains the schema reviewed for that version. Do not upgrade Better Auth until its schema changes have been reviewed and shipped as a reproducible, versioned migration.

## Backups

`npm run db:backup` uses SQLite's online backup API, so it can safely snapshot the live WAL database. It never overwrites or removes the live database. `DATABASE_PATH` selects the source; `BACKUP_DIR` selects the destination. Both can instead be passed as the first and second arguments:

```sh
DATABASE_PATH=/data/anime.sqlite BACKUP_DIR=/mnt/offsite/anime npm run db:backup
npm run db:backup -- /data/anime.sqlite /mnt/offsite/anime
```

The command writes a hidden `.partial-<random>` file, verifies it with SQLite `PRAGMA integrity_check`, and atomically publishes a timestamped `.sqlite` name with a cryptographically random suffix. Publication refuses an existing final name. A crash can leave a partial, but never a selectable final backup. Backup selection and retention jobs must ignore `.partial-*`.

Schedule it daily with cron or the platform scheduler, writing to a separately mounted off-volume filesystem that is subsequently copied to object storage. Keeping 7 daily, 4 weekly, and 6 monthly backups is a reasonable starting policy; adjust it to your recovery requirements and periodically test restores. To inspect and safely remove abandoned partials on the VPS, first confirm no backup process is running, print only partials older than one day, review the list, and then repeat with `-delete`:

```sh
pgrep -f '[s]cripts/backup.mjs' && { echo 'backup is running'; exit 1; }
sudo find /srv/anime-tracker/backups -maxdepth 1 -type f -name '.partial-*' -mmin +1440 -print
# After reviewing exactly that output:
sudo find /srv/anime-tracker/backups -maxdepth 1 -type f -name '.partial-*' -mmin +1440 -delete
```

Example daily cron entry:

```cron
15 3 * * * docker exec -e DATABASE_PATH=/data/anime.sqlite -e BACKUP_DIR=/backups anime-tracker npm run db:backup
```

### Restore

The primary supported restore drill is a VPS bind mount. Run every command below on the Docker host. Replace `anime-CHOSEN.sqlite` with one reviewed final backup; never select `.partial-*` or use a wildcard.

```sh
sudo docker stop anime-tracker
backup=/srv/anime-tracker/backups/anime-CHOSEN.sqlite
data=/srv/anime-tracker/data
recovery=/srv/anime-tracker/data/recovery-$(date -u +%Y%m%dT%H%M%SZ)
sudo sh -ceu '
  backup=$1
  data=$2
  recovery=$3
  test -f "$backup"
  install -d -m 0700 -o 1001 -g 1001 "$recovery"
  for suffix in "" -wal -shm; do
    file=$data/anime.sqlite$suffix
    [ ! -e "$file" ] || mv "$file" "$recovery/"
  done
  test ! -e "$data/anime.sqlite"
  test ! -e "$data/anime.sqlite-wal"
  test ! -e "$data/anime.sqlite-shm"
  install -m 0600 -o 1001 -g 1001 "$backup" "$data/anime.sqlite"
' sh "$backup" "$data" "$recovery"
sudo docker run --rm --user 1001:1001 \
  -e DATABASE_PATH=/data/anime.sqlite \
  -v /srv/anime-tracker/data:/data \
  seasonal-anime-tracker node scripts/migrate.mjs
sudo docker start anime-tracker
sudo docker logs --tail 100 anime-tracker
```

Then verify the public health path, sign-in, expected library records, and one normal write. For rollback, stop the container, move the failed main/`-wal`/`-shm` set into a different timestamped directory, confirm all three host paths are absent, move the complete original set from `$recovery` back to `/srv/anime-tracker/data`, reset it with `sudo chown -R 1001:1001 /srv/anime-tracker/data`, start, and verify again. Never mix sidecars from different database states or overwrite either recovery directory.

For named volumes, stop the app and use a root helper container that mounts both volumes. This is the exact equivalent operator step:

```sh
docker stop anime-tracker
docker run --rm --user 0 -v anime-data:/data -v anime-backups:/backups alpine:3.22 sh -ceu '
  backup=/backups/anime-CHOSEN.sqlite
  test -f "$backup"
  recovery=/data/recovery-$(date -u +%Y%m%dT%H%M%SZ)
  mkdir -m 0700 "$recovery"
  for file in /data/anime.sqlite /data/anime.sqlite-wal /data/anime.sqlite-shm; do
    [ ! -e "$file" ] || mv "$file" "$recovery/"
  done
  test ! -e /data/anime.sqlite
  cp "$backup" /data/anime.sqlite
  chown -R 1001:1001 /data
  chmod 0600 /data/anime.sqlite
'
docker run --rm --user 1001:1001 -e DATABASE_PATH=/data/anime.sqlite \
  -v anime-data:/data seasonal-anime-tracker node scripts/migrate.mjs
docker start anime-tracker
docker logs --tail 100 anime-tracker
```

Railway restore is supported only when the current platform plan can stop the application, export the selected final backup, and attach the same persistent volume exclusively to a stopped maintenance deployment with controlled UID/GID. Railway capabilities and UI workflows change, so this repository does not claim an unverified shell or `sudo` procedure. Otherwise, export the final backup, perform the VPS/local Docker restore drill above, then re-import the verified database through a stopped maintenance deployment before restarting the single application replica.

## Checks

```sh
npm test
npm run lint
npx tsc --noEmit
npm run build
```

`npm run build` intentionally succeeds without production secrets. A running production server still requires a valid absolute `BETTER_AUTH_URL` and a `BETTER_AUTH_SECRET` of at least 32 characters.
