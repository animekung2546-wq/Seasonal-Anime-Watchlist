"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useRef, useState } from "react";

import { authClient } from "@/lib/auth-client";
import { createInFlightGuard, publicAuthError } from "@/lib/auth-ui";

type AuthFormProps = {
  mode: "login" | "register";
  googleEnabled: boolean;
  googleError?: boolean;
};

export function AuthForm({ mode, googleEnabled, googleError = false }: AuthFormProps) {
  const registering = mode === "register";
  const router = useRouter();
  const guard = useRef(createInFlightGuard()).current;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(
    googleError ? publicAuthError("google") : null,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!guard.acquire()) return;
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email"));
    const password = String(formData.get("password"));
    const name = String(formData.get("name") ?? "");

    setPending(true);
    setError(null);

    try {
      const result = registering
        ? await authClient.signUp.email({ name, email, password, callbackURL: "/" })
        : await authClient.signIn.email({ email, password, callbackURL: "/" });

      if (result.error) {
        setError(publicAuthError(registering ? "register" : "login", result.error));
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError(publicAuthError(registering ? "register" : "login"));
    } finally {
      guard.release();
      setPending(false);
    }
  }

  async function handleGoogle() {
    if (!guard.acquire()) return;
    setPending(true);
    setError(null);

    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/",
        errorCallbackURL: registering
          ? "/register?authError=google"
          : "/login?authError=google",
      });

      if (result.error) {
        setError(publicAuthError("google", result.error));
      }
    } catch {
      setError(publicAuthError("google"));
    } finally {
      guard.release();
      setPending(false);
    }
  }

  return (
    <div className="auth-screen">
      <section className="auth-panel">
        <div className="auth-intro">
          <p className="auth-kicker">PRIVATE SCREENING ROOM</p>
          <h1>{registering ? "Create your account" : "Welcome back"}</h1>
          <p>
            {registering
              ? "Start tracking your seasonal anime."
              : "Sign in to continue tracking your anime."}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {registering && (
            <div className="auth-field">
              <label className="auth-label" htmlFor="name">
                Name
              </label>
              <input
                className="auth-input"
                id="name"
                name="name"
                required
                autoComplete="name"
              />
            </div>
          )}
          <div className="auth-field">
            <label className="auth-label" htmlFor="email">
              Email
            </label>
            <input
              className="auth-input"
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
            />
          </div>
          <div className="auth-field">
            <label className="auth-label" htmlFor="password">
              Password
            </label>
            <input
              className="auth-input"
              id="password"
              name="password"
              type="password"
              minLength={8}
              required
              autoComplete={registering ? "new-password" : "current-password"}
            />
          </div>

          <div className="auth-error-space">
            {error && <p className="auth-error" role="alert">{error}</p>}
          </div>

          <button
            className="auth-submit"
            type="submit"
            disabled={pending}
          >
            {pending ? "Please wait…" : registering ? "Create account" : "Sign in"}
          </button>
        </form>

        {googleEnabled && (
          <>
            <div className="auth-divider">
              <span /> or <span />
            </div>

            <button
              className="auth-google"
              type="button"
              onClick={handleGoogle}
              disabled={pending}
            >
              Continue with Google
            </button>
          </>
        )}

        <p className="auth-switch">
          {registering ? "Already have an account?" : "New here?"}{" "}
          <Link
            className="auth-switch-link"
            href={registering ? "/login" : "/register"}
          >
            {registering ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </section>
    </div>
  );
}
