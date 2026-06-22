import type { BetterAuthOptions } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import type Database from "better-sqlite3";

type AuthEnvironment = Record<string, string | undefined>;

export const accountSecurityPolicy: NonNullable<BetterAuthOptions["account"]> = {
  encryptOAuthTokens: true,
  accountLinking: {
    enabled: true,
    disableImplicitLinking: true,
    trustedProviders: ["google"],
    allowDifferentEmails: false,
  },
};

export function resolveAuthEnvironment(environment: AuthEnvironment) {
  const production = environment.NODE_ENV === "production";
  const productionBuild = environment.NEXT_PHASE === "phase-production-build";
  const runtimeProduction = production && !productionBuild;
  const secret = environment.BETTER_AUTH_SECRET?.trim();
  const baseURL = environment.BETTER_AUTH_URL?.trim();

  if (runtimeProduction && !secret) {
    throw new Error("BETTER_AUTH_SECRET is required in production");
  }
  if (runtimeProduction && secret && secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must be at least 32 characters in production");
  }
  if (runtimeProduction && !baseURL) {
    throw new Error("BETTER_AUTH_URL is required in production");
  }
  if (baseURL) {
    let url: URL;
    try {
      url = new URL(baseURL);
    } catch {
      throw new Error("BETTER_AUTH_URL must be a valid absolute HTTP(S) URL");
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("BETTER_AUTH_URL must be a valid absolute HTTP(S) URL");
    }
  }

  const googleClientId = environment.GOOGLE_CLIENT_ID?.trim();
  const googleClientSecret = environment.GOOGLE_CLIENT_SECRET?.trim();

  return {
    baseURL,
    secret,
    googleEnabled: Boolean(googleClientId && googleClientSecret),
    googleClientId,
    googleClientSecret,
  };
}

export function createAuthOptions(
  database: Database.Database,
  environment: AuthEnvironment = process.env,
): BetterAuthOptions {
  const resolved = resolveAuthEnvironment(environment);

  return {
    database,
    baseURL: resolved.baseURL,
    secret: resolved.secret,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    socialProviders: resolved.googleEnabled
      ? {
          google: {
            clientId: resolved.googleClientId!,
            clientSecret: resolved.googleClientSecret!,
          },
        }
      : {},
    account: accountSecurityPolicy,
    plugins: [nextCookies()],
  };
}

export function isGoogleAuthEnabled(environment: AuthEnvironment = process.env) {
  return resolveAuthEnvironment(environment).googleEnabled;
}
