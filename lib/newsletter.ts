export const NEWSLETTER_CONSENT_VERSION = "newsletter-2026-11-09";
export const NEWSLETTER_CONSENT_LABEL = "Email me the weekly Healthspan Report newsletter (optional).";

export interface NewsletterPreference {
  subscribed: boolean;
  updatedAt: string;
}

export function validateNewsletterPreference(input: unknown):
  | { data: { subscribed: boolean }; error?: never }
  | { error: string; data?: never } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Please choose your newsletter preference." };
  }
  const value = input as Record<string, unknown>;
  if (Object.keys(value).length !== 1 || typeof value.subscribed !== "boolean") {
    return { error: "Only a true or false newsletter preference can be saved here." };
  }
  return { data: { subscribed: value.subscribed } };
}
