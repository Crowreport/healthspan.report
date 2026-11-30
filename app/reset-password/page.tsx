"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";
import { Header, Footer } from "@/components/layout";
import { Button, Input, Logo } from "@/components/ui";
import { passwordValidation } from "@/lib/authFlow";
import { useUserStore } from "@/store/useUserStore";
import styles from "./page.module.css";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();
  const invalidLink = searchParams.has("error") || searchParams.has("error_description");
  const clearProfile = useUserStore((state) => state.clearProfile);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [validSession, setValidSession] = useState<boolean | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    let active = true;
    async function verifySession() {
      try {
        const { data: { user }, error: sessionError } = await supabase.auth.getUser();
        if (active) setValidSession(!sessionError && !!user);
      } catch {
        if (active) setValidSession(false);
      }
    }
    if (!invalidLink) void verifySession();
    return () => { active = false; };
  }, [supabase, invalidLink]);

  async function handleUpdatePassword() {
    if (submitting.current || !validSession || invalidLink) return;
    setError("");
    const validationError = passwordValidation(password, confirmPassword);
    if (validationError) { setError(validationError); return; }
    submitting.current = true;
    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError("Your password could not be updated. Try a different password, or request a new reset link if this one has expired.");
        return;
      }
      await supabase.auth.signOut({ scope: "local" });
      clearProfile();
      setPassword(""); setConfirmPassword("");
      setMessage("Password updated. Please sign in with your new password.");
      router.replace("/login?message=password-updated");
      router.refresh();
    } catch {
      setError("We could not connect. Please try again, or request a new reset link.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  const unavailable = invalidLink || validSession === false;
  return <div className={styles.container}><div className={styles.card}>
    <div className={styles.header}>
      <Logo size="md" showText={false} />
      <h1 className={styles.title}>{unavailable ? "This reset link is not available" : "Set a new password"}</h1>
      <p className={styles.subtitle}>{unavailable
        ? "The link may have expired, already been used, or been opened in another browser."
        : "Choose a new password for your Healthspan account."}</p>
    </div>
    {unavailable ? <div>
      <p role="alert">Request a new link, then open the newest email in the same browser where you requested it.</p>
      <Link href="/forgot-password" className={styles.link}>Request a new reset link →</Link>
    </div> : validSession === null ? <p role="status">Verifying your reset link…</p> : <>
      {error && <div className={styles.alert} data-type="error" role="alert">{error}</div>}
      {message && <div className={styles.alert} data-type="success" role="status">{message}</div>}
      <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void handleUpdatePassword(); }}>
        <Input id="password" type="password" autoComplete="new-password" label="New password" value={password}
          onChange={(event) => setPassword(event.target.value)} placeholder="Enter a new password" helperText="At least 6 characters"
          required minLength={6} disabled={loading} />
        <Input id="confirmPassword" type="password" autoComplete="new-password" label="Confirm new password" value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter the same password again"
          required minLength={6} disabled={loading} />
        <Button type="submit" disabled={loading} fullWidth>{loading ? "Updating password…" : "Update password"}</Button>
      </form>
    </>}
    <p className={styles.footerText}><Link href="/login" className={styles.link}>← Back to sign in</Link></p>
  </div></div>;
}

export default function ResetPasswordPage() {
  return <div className={styles.page}><Header /><main className={styles.main}>
    <Suspense fallback={<p role="status">Loading…</p>}><ResetPasswordForm /></Suspense>
  </main><Footer /></div>;
}
