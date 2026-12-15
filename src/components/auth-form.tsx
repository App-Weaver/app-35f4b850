"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth/client";

type Mode = "sign-in" | "sign-up";

type AuthFormProps = {
  configured: boolean;
  initialMode?: Mode;
  redirectTo?: string;
};

const inputClass =
  "w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 focus:outline-none";

export function AuthForm({ configured, initialMode = "sign-in", redirectTo = "/" }: AuthFormProps) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!configured) {
    return (
      <p role="status" className="max-w-sm rounded-xl border border-slate-800 bg-slate-900/80 p-4 text-center text-sm text-slate-300">
        Sign-in isn&apos;t set up yet. Set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET to enable it.
      </p>
    );
  }

  const callbackURL = () => new URL(redirectTo, window.location.origin).toString();

  async function handleGoogle() {
    setError(null);
    setPending("google");
    try {
      const result = await authClient.signIn.social({ provider: "google", callbackURL: callbackURL() });
      if (result?.error) {
        setError(result.error.message || "Could not start Google sign-in.");
        setPending(null);
      }
    } catch {
      setError("Could not start Google sign-in. Please try again.");
      setPending(null);
    }
  }

  async function handleEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setPending("email");
    const trimmedEmail = email.trim().toLowerCase();
    try {
      const result = mode === "sign-up"
        ? await authClient.signUp.email({
          email: trimmedEmail,
          password,
          name: name.trim() || trimmedEmail.split("@")[0],
          callbackURL: callbackURL(),
        })
        : await authClient.signIn.email({ email: trimmedEmail, password, callbackURL: callbackURL() });
      if (result.error) {
        setError(result.error.message || "Authentication failed.");
        setPending(null);
        return;
      }
      if (mode === "sign-up" && !(result.data && "token" in result.data && result.data.token)) {
        setInfo(`Check ${trimmedEmail} to verify your email, then sign in.`);
        setMode("sign-in");
        setPending(null);
        return;
      }
      window.location.assign(redirectTo);
    } catch {
      setError("Authentication request failed. Please try again.");
      setPending(null);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-[#0E1525] p-6 shadow-2xl">
      <h1 className="mb-4 text-lg font-semibold text-white">{mode === "sign-in" ? "Sign in to Chroma Lock" : "Create an account"}</h1>
      <button
        type="button"
        onClick={() => void handleGoogle()}
        disabled={pending !== null}
        className="w-full rounded-lg border border-slate-700 bg-slate-900/90 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60"
      >
        {pending === "google" ? "Redirecting…" : "Continue with Google"}
      </button>
      <div className="my-4 flex items-center gap-3 text-xs text-slate-500">
        <span className="h-px flex-1 bg-slate-800" />
        or
        <span className="h-px flex-1 bg-slate-800" />
      </div>
      <form onSubmit={(event) => void handleEmail(event)} className="space-y-3">
        {mode === "sign-up" && (
          <input
            aria-label="Name"
            placeholder="Name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
          />
        )}
        <input
          aria-label="Email"
          type="email"
          required
          placeholder="Email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={inputClass}
        />
        <input
          aria-label="Password"
          type="password"
          required
          minLength={8}
          placeholder="Password"
          autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={inputClass}
        />
        {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
        {info && <p role="status" className="text-sm text-emerald-400">{info}</p>}
        <button
          type="submit"
          disabled={pending !== null}
          className="w-full rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-cyan-300 active:scale-[0.99] disabled:opacity-60"
        >
          {pending === "email" ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
        </button>
      </form>
      <button
        type="button"
        onClick={() => {
          setMode(mode === "sign-in" ? "sign-up" : "sign-in");
          setError(null);
        }}
        className="mt-4 text-sm text-slate-400 hover:text-cyan-300 hover:underline"
      >
        {mode === "sign-in" ? "Need an account? Sign up" : "Have an account? Sign in"}
      </button>
    </div>
  );
}
