export type AuthOperation = "login" | "register" | "google";

const PUBLIC_AUTH_ERRORS: Record<AuthOperation, string> = {
  login: "Unable to sign in with those details.",
  register: "Unable to create your account.",
  google:
    "Google sign-in could not be completed. Try email sign-in or link Google from your profile.",
};

export function publicAuthError(operation: AuthOperation, rawError?: unknown) {
  void rawError;
  return PUBLIC_AUTH_ERRORS[operation];
}

export function createInFlightGuard() {
  let inFlight = false;

  return {
    acquire() {
      if (inFlight) return false;
      inFlight = true;
      return true;
    },
    release() {
      inFlight = false;
    },
  };
}

export async function linkGoogleWithFeedback(
  link: () => Promise<unknown>,
  release: () => void,
): Promise<string> {
  try {
    const result = await link();
    if (typeof result === "object" && result !== null && "error" in result && result.error) {
      return "ไม่สามารถเริ่มเชื่อมบัญชี Google ได้";
    }
    return "";
  } catch {
    return "ไม่สามารถเริ่มเชื่อมบัญชี Google ได้";
  } finally {
    release();
  }
}
