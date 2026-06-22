"use client";

import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

// Task 9 profile hook: call this from an authenticated "Link Google" button.
// Explicit linking proves control of both the password session and Google account.
export function linkGoogleAccount() {
  return authClient.linkSocial({
    provider: "google",
    callbackURL: "/profile",
    errorCallbackURL: "/profile?authError=google-link",
  });
}
