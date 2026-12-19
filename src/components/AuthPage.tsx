"use client";

import Link from "next/link";
import { useState } from "react";
import type { useRouter } from "next/navigation";
import { errorMessage } from "@/lib/repository";
import { useApp } from "./AppShell";
import { Field } from "./Shared";

export function AuthPage({
  page,
  router,
}: {
  page: "login" | "register";
  router: ReturnType<typeof useRouter>;
}) {
  const { signIn, signUp, toast } = useApp();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  if (emailSent)
    return (
      <div className="narrow">
        <div className="card">
          <p className="eyebrow">Check your inbox</p>
          <h1>Confirm your email</h1>
          <p className="muted">
            We sent you a confirmation link. Open it to verify your account and
            finish your EXPRT profile.
          </p>
          <Link className="btn ghost" href="/login">
            Back to log in
          </Link>
        </div>
      </div>
    );
  return (
    <div className="narrow">
      <div className="card">
        <p className="eyebrow">EXPRT community</p>
        {page === "login" ? (
          <>
            <h1>Welcome back</h1>
            <p className="muted">Log in to ask, answer and contribute.</p>
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                setBusy(true);
                setError("");
                const values = new FormData(event.currentTarget),
                  email = String(values.get("email")).trim().toLowerCase(),
                  password = String(values.get("password"));
                try {
                  await signIn(email, password);
                  toast("You are logged in.");
                  const next = new URLSearchParams(window.location.search).get(
                    "next",
                  );
                  router.push(next?.startsWith("/") ? next : "/");
                } catch (cause) {
                  setError(errorMessage(cause));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Field label="Email">
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="you@company.com"
                  autoComplete="email"
                />
              </Field>
              <Field label="Password">
                <input
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                />
              </Field>
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
              <div className="row">
                <button className="btn" disabled={busy}>
                  {busy ? "Logging in…" : "Log in"}
                </button>
                <Link className="btn ghost" href="/register">
                  Create account
                </Link>
              </div>
            </form>
            <p className="hint" style={{ marginTop: 18 }}>
              Just browsing? <Link href="/">Continue as guest</Link> to read
              public questions.
            </p>
          </>
        ) : (
          <>
            <h1>Join EXPRT</h1>
            <p className="muted">Create your professional community profile.</p>
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                setBusy(true);
                setError("");
                const values = new FormData(event.currentTarget),
                  name = String(values.get("name")).trim(),
                  email = String(values.get("email")).trim().toLowerCase(),
                  password = String(values.get("password"));
                if (
                  password.length < 8 ||
                  !/[a-z]/i.test(password) ||
                  !/[0-9]/.test(password)
                ) {
                  setError(
                    "Use at least 8 characters with a letter and a number.",
                  );
                  setBusy(false);
                  return;
                }
                try {
                  const needsConfirmation = await signUp(name, email, password);
                  if (needsConfirmation) setEmailSent(true);
                  else {
                    toast("Account created.");
                    router.push("/profile/setup");
                  }
                } catch (cause) {
                  setError(errorMessage(cause));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Field label="Full name">
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={120}
                />
              </Field>
              <Field label="Email">
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                />
              </Field>
              <Field label="Password">
                <input
                  name="password"
                  type="password"
                  minLength={8}
                  autoComplete="new-password"
                  required
                />
                <small>
                  At least 8 characters, with a letter and a number.
                </small>
              </Field>
              <label
                className="row"
                style={{
                  fontWeight: 400,
                  alignItems: "flex-start",
                  margin: "16px 0",
                }}
              >
                <input type="checkbox" name="consent" required />
                <span>
                  I agree to the Terms and Privacy Notice and consent to my data
                  being used for my account.
                </span>
              </label>
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
              <div className="row">
                <button className="btn" disabled={busy}>
                  {busy ? "Creating account…" : "Create account"}
                </button>
                <Link className="btn ghost" href="/login">
                  I have an account
                </Link>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
