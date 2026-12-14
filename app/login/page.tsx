"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, Suspense } from "react";
import Link from "next/link";

import { createClient } from "@/utils/supabase/client";
import { Header, Footer } from "@/components/layout";
import { Button, Input, Logo } from "@/components/ui";
import { useUserStore } from "@/store/useUserStore";
import styles from "./page.module.css";
import { safeAuthReturnPath } from "@/lib/authFlow";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();
  const setProfile = useUserStore((s) => s.setProfile);
  const queryMessage = searchParams.get("message");
  const destination = safeAuthReturnPath(searchParams.get("redirectedFrom"));
  const signUpHref = `/signup?redirectedFrom=${encodeURIComponent(destination)}`;
  const initialFeedback = (() => {
    if (queryMessage === "email-verified") {
      return {
        message: "Email verified successfully! You can now sign in.",
        error: "",
      };
    }

    if (queryMessage === "verification-error") {
      return {
        message: "",
        error: "This confirmation link has expired, has already been used, or was opened in another browser. Try signing in if you have already confirmed, or request a new confirmation link.",
      };
    }

    if (queryMessage === "password-updated") {
      return {
        message: "Password updated successfully! Please sign in with your new password.",
        error: "",
      };
    }

    return { message: "", error: "" };
  })();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialFeedback.error);
  const [message, setMessage] = useState(initialFeedback.message);
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);

  async function handleLogin() {
    if (submitting.current) return;
    submitting.current = true;
    setError(""); setMessage(""); setLoading(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(), password,
      });
      if (signInError || !data.user) {
        if (signInError?.code === "email_not_confirmed" || signInError?.message === "Email not confirmed") {
          router.push(`/check-email?email=${encodeURIComponent(email.trim())}`);
        } else {
          setError("Could not sign in. Please check your email and password and try again.");
        }
        return;
      }
      const { data: userData, error: userError } = await supabase.from("users")
        .select("username, first_name, last_name, role").eq("id", data.user.id).single();
      if (userError || !userData) {
        setError("You are signed in, but your account details could not be loaded. Please try again.");
        return;
      }
      setProfile({
        id: data.user.id, username: userData.username, firstName: userData.first_name,
        lastName: userData.last_name, role: userData.role === "admin" ? "admin" : "member",
        email: data.user.email || "",
      });
      setMessage("You have successfully signed in.");
      router.replace(destination);
      router.refresh();
    } catch {
      setError("We could not connect. Please try again; your details are still here.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <Logo size="md" showText={false} />
          <h1 className={styles.title}>Welcome back</h1>
          <p className={styles.subtitle}>Sign in to your Healthspan account</p>
        </div>

        {error && <div className={styles.alert} data-type="error" role="alert">{error}</div>}
        {queryMessage === "verification-error" && <Link href="/check-email">Confirmation help</Link>}
        {message && <div className={styles.alert} data-type="success" role="status">{message}</div>}

        <form className={styles.form} onSubmit={(e) => { e.preventDefault(); handleLogin(); }}>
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
            id="password"
            type="password"
            autoComplete="current-password"
            label="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            required
            disabled={loading}
          />



          <Button type="submit" disabled={loading} fullWidth>
            {loading ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        <div className={styles.forgotLink}>
          <Link href="/forgot-password">Forgot your password?</Link>
        </div>

        <p className={styles.footerText}>
          Don&apos;t have an account?{" "}
          <Link href={signUpHref} className={styles.link}>
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className={styles.page}>
      <Header />
      <main className={styles.main}>
        <Suspense fallback={<div className={styles.loading}>Loading...</div>}>
          <LoginForm />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
