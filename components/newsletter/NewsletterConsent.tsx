"use client";

import { NEWSLETTER_CONSENT_LABEL } from "@/lib/newsletter";
import styles from "./newsletter.module.css";

export default function NewsletterConsent({ id, checked, onChange, disabled = false }: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return <div>
    <label className={styles.choice} htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} disabled={disabled}
        onChange={(event) => onChange(event.target.checked)} aria-describedby={`${id}-help`} />
      <span>{NEWSLETTER_CONSENT_LABEL}</span>
    </label>
    <p id={`${id}-help`} className={styles.help}>
      Your account, comments, and saved items work without the newsletter. You can change your choice in Settings anytime.
    </p>
  </div>;
}
