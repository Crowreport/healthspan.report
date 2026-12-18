"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, Suspense } from "react";
import Link from "next/link";

import { createClient } from "@/utils/supabase/client";
import { Header, Footer } from "@/components/layout";
import { Button, Input, Logo } from "@/components/ui";
import styles from "./page.module.css";
import {
  authCallbackUrl,
  authEmailError,
  passwordValidation,
  safeAuthReturnPath,
} from "@/lib/authFlow";
import NewsletterConsent from "@/components/newsletter/NewsletterConsent";
import { NEWSLETTER_CONSENT_VERSION } from "@/lib/newsletter";

function SignInReturnLink() {
  const searchParams = useSearchParams();

  const destination = safeAuthReturnPath(
    searchParams.get("redirectedFrom")
  );

  return (
    <Link
      href={`/login?redirectedFrom=${encodeURIComponent(destination)}`}
      className={styles.link}
    >
      Sign in
    </Link>
  );
}


export default function SignUpPage() {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newsletterOptIn, setNewsletterOptIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const submitting = useRef(false);

  async function handleSignUp() {
    if (submitting.current) return;
    setError("");
    setMessage("");

    // Validation
    if (!username.trim()) {
      setError("Username is required");
      return;
    }

    if (username.trim().length < 3 || username.trim().length > 20) {
      setError("Username must be between 3 and 20 characters");
      return;
    }

    const usernameRegex = /^[a-zA-Z0-9_]+$/;
    if (!usernameRegex.test(username.trim())) {
      setError("Username can only contain letters, numbers, and underscores");
      return;
    }

    if (!firstName.trim()) {
      setError("First name is required");
      return;
    }

    if (!lastName.trim()) {
      setError("Last name is required");
      return;
    }

    const passwordError = passwordValidation(password, confirmPassword);
    if (passwordError) { setError(passwordError); return; }
    submitting.current = true;
    setLoading(true);
    try {
      const destination = safeAuthReturnPath(
        new URL(window.location.href).searchParams.get("redirectedFrom")
      );

      const confirmationUrl = new URL(
        authCallbackUrl(window.location.origin, "signup")
      );

      const loginReturnUrl =
        `/login?message=email-verified&redirectedFrom=${encodeURIComponent(destination)}`;

      confirmationUrl.searchParams.set("next", loginReturnUrl);
      const { error: signUpError } = await supabase.auth.signUp({
        email: email.trim(), password,
        options: {
          emailRedirectTo: confirmationUrl.toString(),
          data: {
            username: username.trim(), first_name: firstName.trim(), last_name: lastName.trim(),
            newsletter_opt_in: newsletterOptIn,
            newsletter_consent_version: NEWSLETTER_CONSENT_VERSION,
          },
        },
      });
      if (signUpError) {
        setError(signUpError.code?.includes("rate_limit") ? authEmailError(signUpError)
          : "We could not create your account. Please check your details and try again.");
        return;
      }
      setMessage("Check your email for the next step.");
      router.push(`/check-email?email=${encodeURIComponent(email.trim())}`);
    } catch {
      setError("We could not connect. Your details are still here; please try again.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <Header />
      <main className={styles.main}>
        <div className={styles.container}>
          <div className={styles.card}>
            <div className={styles.header}>
              <Logo size="md" showText={false} />
              <h1 className={styles.title}>Create your account</h1>
              <p className={styles.subtitle}>
                Join the Healthspan community
              </p>
            </div>

            {error && <div className={styles.alert} data-type="error" role="alert">{error}</div>}
            {message && <div className={styles.alert} data-type="success" role="status">{message}</div>}

            <form className={styles.form} onSubmit={(e) => { e.preventDefault(); handleSignUp(); }}>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                label="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                disabled={loading}
              />

              <Input
                id="username"
                type="text"
                autoComplete="username"
                maxLength={20}
                label="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Choose a username"
                helperText="3-20 characters, letters, numbers, and underscores only"
                required
                disabled={loading}
              />

              <div className={styles.nameRow}>
                <Input
                  id="firstName"
                  type="text"
                  autoComplete="given-name"
                  maxLength={100}
                  label="First name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First name"
                  required
                  disabled={loading}
                />
                <Input
                  id="lastName"
                  type="text"
                  autoComplete="family-name"
                  maxLength={100}
                  label="Last name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last name"
                  required
                  disabled={loading}
                />
              </div>

              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                minLength={6}
                label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password"
                helperText="At least 6 characters"
                required
                disabled={loading}
              />

              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={6}
                label="Confirm password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your password"
                required
                disabled={loading}
              />

              <NewsletterConsent id="signup-newsletter" checked={newsletterOptIn}
                onChange={setNewsletterOptIn} disabled={loading} />

              <Button type="submit" disabled={loading} fullWidth>
                {loading ? "Creating account..." : "Create account"}
              </Button>
            </form>

            <p className={styles.footerText}>
              Already have an account?{" "}
              <Suspense
                fallback={
                  <Link href="/login" className={styles.link}>
                    Sign in
                  </Link>
                }
              >
                <SignInReturnLink />
              </Suspense>
            </p>

            <p className={styles.terms}>
              By creating an account, you agree to our{" "}
              <Link href="/terms">Terms of Service</Link> and{" "}
              <Link href="/privacy">Privacy Policy</Link>
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
