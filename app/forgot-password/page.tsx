"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";
import { Header, Footer } from "@/components/layout";
import { Button, Input, Logo } from "@/components/ui";
import { authCallbackUrl, authEmailError } from "@/lib/authFlow";
import styles from "./page.module.css";

export default function ForgotPasswordPage() {
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);

  async function handleSendReset() {
    if (submitting.current) return;
    if (!email.trim()) { setError("Please enter your email address."); return; }
    submitting.current = true;
    setLoading(true);
    setError("");
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: authCallbackUrl(window.location.origin, "recovery"),
      });
      if (resetError) { setError(authEmailError(resetError)); return; }
      setEmailSent(true);
    } catch {
      setError("We could not connect. Please try again; your email address is still here.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return <div className={styles.page}>
    <Header />
    <main className={styles.main}>
      <div className={styles.container}><div className={styles.card}>
        <div className={styles.header}>
          <Logo size="md" showText={false} />
          <h1 className={styles.title}>{emailSent ? "Check your email" : "Forgot your password?"}</h1>
          <p className={styles.subtitle}>{emailSent
            ? "If an account exists for this address, you will receive a password reset link."
            : "Enter your email address and we will send you a link to reset your password."}</p>
          {emailSent && <p className={styles.email}>{email.trim()}</p>}
        </div>
        {error && <div className={styles.alert} data-type="error" role="alert">{error}</div>}
        {emailSent ? <div className={styles.instructions}>
          <p role="status">Open the link in this browser to choose a new password.</p>
          <div className={styles.tip}><strong>Cannot find the email?</strong><br />Check your spam folder. Use the newest reset email; each link works only once.</div>
          <Button variant="secondary" onClick={() => { setEmailSent(false); setError(""); }} fullWidth>Back to reset request</Button>
        </div> : <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void handleSendReset(); }}>
          <Input id="email" type="email" autoComplete="email" label="Email address" value={email}
            onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required disabled={loading} />
          <Button type="submit" disabled={loading} fullWidth>{loading ? "Sending…" : "Send reset email"}</Button>
        </form>}
        <p className={styles.footerText}><Link href="/login" className={styles.link}>← Back to sign in</Link></p>
      </div></div>
    </main>
    <Footer />
  </div>;
}
