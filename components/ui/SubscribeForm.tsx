"use client";

import Link from "next/link";
import styles from "./SubscribeForm.module.css";

interface SubscribeFormProps {
  variant?: "inline" | "stacked";
  className?: string;
}

export default function SubscribeForm({
  variant = "inline",
  className = "",
}: SubscribeFormProps) {
  return (
    <div className={`${styles.form} ${styles[variant]} ${className}`.trim()}>
      <Link href="/settings#newsletter" className={styles.preferenceLink}>Choose newsletter preference</Link>
    </div>
  );
}
