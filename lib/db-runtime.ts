import type Database from "better-sqlite3";

export function createDatabaseGetter(open: () => Database.Database) {
  let instance: Database.Database | undefined;

  return () => {
    instance ??= open();
    return instance;
  };
}
