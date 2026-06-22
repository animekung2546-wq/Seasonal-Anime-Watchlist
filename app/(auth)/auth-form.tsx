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
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 py-12 text-zinc-100">
      <section className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-8 shadow-2xl">
        <h1 className="text-3xl font-semibold tracking-tight">
          {registering ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          {registering
            ? "Start tracking your seasonal anime."
            : "Sign in to continue tracking your anime."}
        </p>

        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          {registering && (
            <div>
              <label className="mb-2 block text-sm font-medium" htmlFor="name">
                Name
              </label>
              <input
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-400/30"
                id="name"
                name="name"
                required
                autoComplete="name"
              />
            </div>
          )}
          <div>
            <label className="mb-2 block text-sm font-medium" htmlFor="email">
              Email
            </label>
            <input
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-400/30"
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium" htmlFor="password">
              Password
            </label>
            <input
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-400/30"
              id="password"
              name="password"
              type="password"
              minLength={8}
              required
              autoComplete={registering ? "new-password" : "current-password"}
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-950/70 px-3 py-2 text-sm text-red-200" role="alert">
              {error}
            </p>
          )}

          <button
            className="w-full rounded-lg bg-violet-500 px-4 py-2.5 font-semibold text-white hover:bg-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-300 disabled:cursor-not-allowed disabled:opacity-60"
            type="submit"
            disabled={pending}
          >
            {pending ? "Please wait…" : registering ? "Create account" : "Sign in"}
          </button>
        </form>

        {googleEnabled && (
          <>
            <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-zinc-500">
              <span className="h-px flex-1 bg-zinc-800" /> or{" "}
              <span className="h-px flex-1 bg-zinc-800" />
            </div>

            <button
              className="w-full rounded-lg border border-zinc-700 px-4 py-2.5 font-medium hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-zinc-400 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              onClick={handleGoogle}
              disabled={pending}
            >
              Continue with Google
            </button>
          </>
        )}

        <p className="mt-6 text-center text-sm text-zinc-400">
          {registering ? "Already have an account?" : "New here?"}{" "}
          <Link
            className="font-medium text-violet-300 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-violet-300"
            href={registering ? "/login" : "/register"}
          >
            {registering ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </section>
    </div>
  );
}
