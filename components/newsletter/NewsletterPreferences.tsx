"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import type { NewsletterPreference } from "@/lib/newsletter";
import NewsletterConsent from "./NewsletterConsent";
import styles from "./newsletter.module.css";

export default function NewsletterPreferences() {
  const [saved, setSaved] = useState<NewsletterPreference | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);
  const submitting = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/newsletter-preference", { cache: "no-store", signal: controller.signal });
        const payload = await response.json().catch(() => null);
        if (!response.ok || typeof payload?.preference?.subscribed !== "boolean") {
          setNeedsLogin(response.status === 401);
          throw new Error(payload?.error || "We could not load your newsletter preference. Please try again.");
        }
        setNeedsLogin(false);
        setSaved(payload.preference);
        setSubscribed(payload.preference.subscribed);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error && cause.name !== "TypeError"
          ? cause.message : "We could not connect. Please try loading your preference again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [retry]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !saved || subscribed === saved.subscribed) return;
    submitting.current = true;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/newsletter-preference", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscribed }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || typeof payload?.preference?.subscribed !== "boolean") {
        setNeedsLogin(response.status === 401);
        throw new Error(payload?.error || "Your newsletter preference could not be saved. Your choice is still here; please try again.");
      }
      setNeedsLogin(false);
      setSaved(payload.preference);
      setSubscribed(payload.preference.subscribed);
      setMessage(payload.preference.subscribed
        ? "Preference saved. You have opted in to the newsletter."
        : "Preference saved. You have opted out of the newsletter. Your account is unchanged.");
    } catch (cause) {
      setError(cause instanceof Error && cause.name !== "TypeError" ? cause.message
        : "We could not connect. Your choice is still here; please try again.");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  const changed = saved !== null && subscribed !== saved.subscribed;
  return <section id="newsletter" className={styles.section} aria-labelledby="newsletter-heading">
    <h2 id="newsletter-heading" className={styles.title}>Newsletter preference</h2>
    <p className={styles.body}>Choose whether you would like to receive the weekly Healthspan Report by email.</p>
    {loading ? <p className={styles.body} role="status">Loading your preference…</p> : saved ? <form onSubmit={save}>
      <NewsletterConsent id="settings-newsletter" checked={subscribed} disabled={saving}
        onChange={(checked) => { setSubscribed(checked); setError(""); setMessage(""); }} />
      <div className={styles.actions}>
        <Button type="submit" disabled={!changed || saving}>{saving ? "Saving…" : "Save newsletter preference"}</Button>
        <Button type="button" variant="outline" disabled={!changed || saving} onClick={() => {
          setSubscribed(saved.subscribed); setError(""); setMessage("Changes discarded.");
        }}>Discard changes</Button>
      </div>
    </form> : !needsLogin && <div className={styles.actions}>
      <Button type="button" variant="outline" onClick={() => setRetry((value) => value + 1)}>Try again</Button>
    </div>}
    {error && <p role="alert" className={`${styles.message} ${styles.error}`}>{error}</p>}
    {needsLogin && <Link className={styles.link} href="/login?redirectedFrom=/settings%23newsletter">Sign in to manage your preference</Link>}
    <p role="status" className={styles.message}>{message}</p>
  </section>;
}
