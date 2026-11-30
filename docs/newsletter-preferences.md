# Newsletter preference

## What is implemented

Signup includes a separate, optional checkbox that starts unticked. A new
account's explicit boolean choice and consent wording version are passed as
signup metadata. Migration `024_newsletter_preferences.sql` captures that choice
in an owner-private table independent of account details, credentials, comments,
and saved items. Existing accounts start opted out. Consent time, source, and
version are stamped by database triggers; members can update only their own
`subscribed` flag and cannot forge identity or evidence fields.

Only initial account creation reads signup metadata. Logging in, updating auth
metadata, or rerunning an import must not be used to resubscribe a member.
Opting out keeps the account intact and records the withdrawal time; repeated
saves of the same value do not rewrite consent evidence.

Settings provides a newsletter preference form with load/save feedback, discard,
duplicate-submit protection, and preservation of the choice on failure. The
footer now links to `/settings#newsletter` instead of displaying simulated
subscription success. Signup without opting in is allowed.

`GET/PATCH /api/newsletter-preference` require a verified server session. Writes
check the request origin, accept only a boolean `subscribed`, derive ownership
from the session, and return private uncached responses. Anonymous and other
members cannot read or change the preference through database policies.

## Database and verification

Migration 024 was applied to the connected Healthspan Supabase project on
November 9, 2026. No existing account roles or credentials were changed.

- `node --experimental-strip-types scripts/test-newsletter.mjs`: 52 checks
  against validation and the actual API handlers, including owner scoping,
  malformed/oversized bodies, forged fields, origin rejection, unauthenticated
  requests, and database errors.
- `scripts/test-newsletter-permissions.sql`: passed in Supabase. Tests explicit
  signup consent, missing/string consent defaulting out, owner opt-in/out,
  stamped evidence, idempotence, account preservation, cross-owner and anonymous
  denial, protected evidence fields, and metadata edits not resubscribing.
  Every fixture and test write was rolled back; no signup emails were sent.
- TypeScript, targeted ESLint, and the final production build passed on Node
  22.23.4. The 44 auth regression checks also passed after this change.
- Actual browser save, refresh persistence, opt-out, and discard passed. The
  original opted-out preference was restored, and the protected profile still
  loaded afterward.
- Signup's checkbox starts unchecked and responds to keyboard Space. At a 390px
  viewport the signup has no horizontal overflow, and the newsletter Settings
  section reflows without overflow. Labels and action buttons provide at least
  48px targets. At Kunj's request, text now follows the site's existing 14–16px
  body/control sizing and 20px section headings rather than fixed 24px text.
  The temporary viewport override
  was reset.

## Still separate work

This implements stored preferences, not newsletter delivery. No Resend audience,
campaign, SMTP setup, or newsletter emails are created or sent. Before enabling
delivery, Rob's sender/domain setup and a campaign integration must honor the
current preference AND verified email address, synchronize provider suppression
and unsubscribe events, and never resubscribe people during login/import.
Email unsubscribe links and provider webhooks remain future integration work.

No code was pushed or deployed as part of this feature.
