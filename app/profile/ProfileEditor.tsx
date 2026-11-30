"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  DISPLAY_NAME_LIMIT, INTRODUCTION_LIMIT, INTEREST_LIMIT, PROFILE_INTERESTS,
  validateMemberProfile,
} from "@/lib/memberProfile";
import type { MemberProfile, MemberProfileInput } from "@/lib/memberProfile";
import styles from "./profile.module.css";

export default function ProfileEditor() {
  const [saved, setSaved] = useState<MemberProfile | null>(null);
  const [draft, setDraft] = useState<MemberProfileInput>({ displayName: "", introduction: "", interests: [] });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [retry, setRetry] = useState(0);
  const savingRef = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/profile", { cache: "no-store", signal: controller.signal });
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload?.profile) {
          setNeedsLogin(response.status === 401);
          throw new Error(payload?.error || "We could not load your profile. Please try again.");
        }
        setNeedsLogin(false);
        const profile: MemberProfile = payload.profile;
        setSaved(profile);
        setDraft({ displayName: profile.displayName, introduction: profile.introduction, interests: profile.interests });
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error && cause.name !== "TypeError" ? cause.message : "We could not connect. Please try loading your profile again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [retry]);

  const changed = saved !== null && (saved.updatedAt === null ||
    saved.displayName !== draft.displayName || saved.introduction !== draft.introduction ||
    JSON.stringify(saved.interests) !== JSON.stringify(draft.interests));

  function edit(update: Partial<MemberProfileInput>) {
    setDraft((current) => ({ ...current, ...update }));
    setStatus("");
    setError("");
  }

  function toggleInterest(interest: string) {
    const selected = draft.interests.includes(interest);
    if (!selected && draft.interests.length >= INTEREST_LIMIT) return;
    const next = selected ? draft.interests.filter((item) => item !== interest) : [...draft.interests, interest];
    edit({ interests: PROFILE_INTERESTS.filter((item) => next.includes(item)) });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current || !changed) return;
    const validated = validateMemberProfile(draft);
    if (validated.error || !validated.data) {
      setError(validated.error || "Please check your profile details.");
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(validated.data),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.profile) {
        setNeedsLogin(response.status === 401);
        throw new Error(payload?.error || "Your profile could not be saved. Your changes are still here; please try again.");
      }
      setNeedsLogin(false);
      const profile: MemberProfile = payload.profile;
      setSaved(profile);
      setDraft({ displayName: profile.displayName, introduction: profile.introduction, interests: profile.interests });
      setStatus("Profile saved. Your changes are up to date.");
    } catch (cause) {
      setError(cause instanceof Error && cause.name !== "TypeError" ? cause.message : "We could not connect. Your changes are still here; please try again.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (loading) return <div className={styles.loading} role="status">Loading your profile…</div>;
  if (!saved) return <section className={styles.card}>
    <h2>Your profile</h2><p role="alert">{error}</p>
    {needsLogin ? <Link className={styles.primary} href="/login?redirectedFrom=/profile">Sign in</Link>
      : <button className={styles.primary} onClick={() => setRetry((value) => value + 1)}>Try again</button>}
  </section>;

  const initials = draft.displayName.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0] || "").join("").toUpperCase() || "?";

  return <div className={styles.grid}>
    <form className={styles.card} onSubmit={save} aria-labelledby="profile-heading">
      <div className={styles.cardHeader}>
        <h2 id="profile-heading">My profile</h2>
        <span className={styles.state}>{saving ? "Saving…" : changed ? "Unsaved changes" : "Up to date"}</span>
      </div>
      <fieldset className={styles.fields} disabled={saving}>
        <div className={styles.field}>
          <label htmlFor="display-name">Display name <span className={styles.required}>(required)</span></label>
          <p id="display-name-help" className={styles.help}>The name you would like to go by.</p>
          <input id="display-name" value={draft.displayName} onChange={(event) => edit({ displayName: event.target.value })}
            maxLength={DISPLAY_NAME_LIMIT} required autoComplete="nickname" aria-describedby="display-name-help" />
        </div>
        <div className={styles.field}>
          <label htmlFor="introduction">A little about you <span className={styles.required}>(optional)</span></label>
          <p id="introduction-help" className={styles.help}>Share an interest, a goal, or what brought you to Healthspan.</p>
          <textarea id="introduction" value={draft.introduction} onChange={(event) => edit({ introduction: event.target.value })}
            maxLength={INTRODUCTION_LIMIT} rows={4} aria-describedby="introduction-help introduction-count"
            placeholder="I enjoy staying active and discovering small ways to live well…" />
          <p id="introduction-count" className={styles.counter}>{draft.introduction.length} / {INTRODUCTION_LIMIT} characters</p>
        </div>
        <fieldset className={styles.interestFieldset}>
          <legend>Your interests <span className={styles.required}>(optional)</span></legend>
          <p id="interest-help" className={styles.help}>Choose up to {INTEREST_LIMIT}. You can change these anytime.</p>
          <div className={styles.interests}>
            {PROFILE_INTERESTS.map((interest) => {
              const checked = draft.interests.includes(interest);
              const disabled = !checked && draft.interests.length >= INTEREST_LIMIT;
              return <label key={interest} className={styles.interest} data-selected={checked} data-disabled={disabled}>
                <input type="checkbox" checked={checked} disabled={disabled} onChange={() => toggleInterest(interest)} aria-describedby="interest-help" />
                <span>{interest}</span>
              </label>;
            })}
          </div>
          <p className={styles.counter} aria-live="polite">{draft.interests.length} of {INTEREST_LIMIT} selected</p>
        </fieldset>
      </fieldset>
      <div className={styles.messages}>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {needsLogin && <Link href="/login?redirectedFrom=/profile">Sign in again</Link>}
        <p className={styles.success} role="status">{status}</p>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} disabled={!changed || saving} onClick={() => {
          setDraft({ displayName: saved.displayName, introduction: saved.introduction, interests: [...saved.interests] });
          setError(""); setStatus("Changes discarded.");
        }}>Discard changes</button>
        <button type="submit" className={styles.primary} disabled={!changed || saving}>{saving ? "Saving profile…" : "Save profile"}</button>
      </div>
    </form>
    <aside className={styles.preview} aria-label="Your profile preview">
      <p className={styles.eyebrow}>YOUR PROFILE PREVIEW</p>
      <div className={styles.avatar} aria-hidden="true">{initials}</div>
      <h2>{draft.displayName.trim() || "Your display name"}</h2>
      <p className={styles.bio}>{draft.introduction.trim() || "Your introduction will appear here."}</p>
      <div className={styles.previewInterests}>
        {draft.interests.map((interest) => <span key={interest}>{interest}</span>)}
      </div>
      <div className={styles.privacyNote}>
        <strong>Your space, your choice.</strong>
        <p>Only you can view this profile for now. Your email and password are never shown here.</p>
      </div>
      <Link className={styles.backLink} href="/settings">Account settings →</Link>
    </aside>
  </div>;
}
