import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("container migrates then execs Next directly as PID 1", () => {
  const dockerfile = readFileSync("Dockerfile", "utf8");
  assert.match(dockerfile, /mkdir -p \/data \/backups/);
  assert.match(dockerfile, /chown nextjs:nextjs \/data \/backups/);
  assert.match(dockerfile, /VOLUME \["\/data", "\/backups"\]/);
  assert.match(
    dockerfile,
    /CMD \["sh", "-c", "npm run db:migrate && exec node node_modules\/next\/dist\/bin\/next start"\]/,
  );
  assert.doesNotMatch(dockerfile, /exec npm start/);
});

test("eslint ignores linked worktree build artifacts", () => {
  const config = readFileSync("eslint.config.mjs", "utf8");
  assert.match(config, /["']\.worktrees\/\*\*["']/);
});

test("backup publication uses a non-final partial and atomic no-overwrite link", () => {
  const script = readFileSync("scripts/backup.mjs", "utf8");
  assert.match(script, /\.partial-/);
  assert.match(script, /integrity_check/);
  assert.match(script, /linkSync\(partial, destination\)/);
});

test("restore commands distinguish VPS host paths, named volumes, and Railway", () => {
  const readme = readFileSync("README.md", "utf8");
  assert.match(readme, /docker stop anime-tracker/);
  assert.match(readme, /data=\/srv\/anime-tracker\/data/);
  assert.match(readme, /\$data\/anime\.sqlite/);
  assert.match(readme, /\/srv\/anime-tracker\/backups\/anime-CHOSEN\.sqlite/);
  assert.match(readme, /docker run --rm --user 0/);
  assert.match(readme, /Railway[\s\S]*stopped maintenance deployment/);
  assert.match(readme, /Railway[\s\S]*\/backups[\s\S]*(durable|persistent)[\s\S]*off-volume/i);
  assert.match(readme, /outside[^\n]*\/data[^\n]*failure domain/i);
  assert.match(readme, /must not silently[^\n]*ephemeral/i);
  assert.match(readme, /sudo sh -ceu '[\s\S]*' sh "\$backup" "\$data" "\$recovery"/);
  assert.doesNotMatch(readme, /\nfind \/srv\/anime-tracker\/backups/);
  assert.match(readme, /sudo find \/srv\/anime-tracker\/backups/g);
  const commandBlocks = [...readme.matchAll(/```(?:sh|cron)\n([\s\S]*?)```/g)].map((match) => match[1]);
  for (const block of commandBlocks.filter((commands) => commands.includes("docker exec"))) {
    assert.doesNotMatch(block, /\bsudo\b/);
  }
});
