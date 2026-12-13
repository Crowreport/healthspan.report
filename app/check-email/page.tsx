"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";

import { Header, Footer } from "@/components/layout";
import { Button, Input } from "@/components/ui";
import styles from "./page.module.css";
import { createClient } from "@/utils/supabase/client";
import { authCallbackUrl, authEmailError } from "@/lib/authFlow";

function CheckEmailContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";
  const hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const [resendEmail, setResendEmail] = useState(email);
  const [cooldown, setCooldown] = useState(hasEmail ? 60 : 0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const submitting = useRef(false);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resendEmail);

  useEffect(() => {
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, []);

  async function resend() {
    if (submitting.current || cooldown > 0 || !validEmail) return;
    submitting.current = true;
    setSending(true); setError(""); setMessage("");
    try {
      const { error: sendError } = await createClient().auth.resend({
        type: "signup", email: resendEmail.trim(),
        options: { emailRedirectTo: authCallbackUrl(window.location.origin, "signup") },
      });
      if (sendError) setError(authEmailError(sendError));
      else setMessage("If your account still needs confirmation, a new link is on its way.");
    } catch {
      setError("We could not connect. Please try again shortly.");
    } finally {
      setCooldown(60); setSending(false); submitting.current = false;
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.iconWrapper}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
              <polyline points="22,6 12,13 2,6" />
            </svg>
          </div>
          <h1 className={styles.title}>Check your email</h1>
          <p className={styles.subtitle}>
            Check your inbox for a confirmation link for
          </p>
          <p className={styles.email}>{email || "your email address"}</p>
        </div>

        <div className={styles.instructions}>
          <p>
            Click the link in your email to verify your account. Once verified,
            you can sign in to Healthspan.
          </p>

          <div className={styles.tip}>
            <strong>Can&apos;t find the email?</strong>
            <br />
            Check your spam folder. Verification emails sometimes end up there.
          </div>
          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
          {!hasEmail && <Input id="resend-email" type="email" autoComplete="email" label="Confirmation email address"
            value={resendEmail} onChange={(event) => setResendEmail(event.target.value)} disabled={sending} />}
          <Button type="button" variant="secondary" fullWidth
            disabled={sending || cooldown > 0 || !validEmail} onClick={() => { void resend(); }}>
            {sending ? "Sending…" : cooldown > 0 ? `Resend available in ${cooldown}s` : "Resend confirmation email"}
          </Button>

          <div className={styles.actions}>
            <Link href="/login">
              <Button variant="primary" fullWidth>
                Go to sign in
              </Button>
            </Link>
          </div>
          <p>Already confirmed your email? You can sign in with your existing account.</p>
        </div>
      </div>
    </div>
  );
}

export default function CheckEmailPage() {
  return (
    <div className={styles.page}>
      <Header />
      <main className={styles.main}>
        <Suspense fallback={<div className={styles.loading}>Loading...</div>}>
          <CheckEmailContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
