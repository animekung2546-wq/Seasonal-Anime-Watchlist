import { betterAuth } from "better-auth";
import type Database from "better-sqlite3";

import { createAuthOptions, type AuthEnvironment } from "./auth-options";

export function createAuthGetter(
  getDatabase: () => Database.Database,
  environment: () => AuthEnvironment = () => process.env,
) {
  let instance: ReturnType<typeof betterAuth> | undefined;

  return () => {
    instance ??= betterAuth(createAuthOptions(getDatabase(), environment()));
    return instance;
  };
}
