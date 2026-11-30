# Member profile editing

Members can edit a display name (required, up to 60 characters), introduction
(optional, up to 500 characters), and up to five interests. The `/profile` page
includes a live preview, save feedback, and discard controls. Failed saves retain
the form contents; an immediate submission guard prevents duplicate clicks.

Open **My profile** from the signed-in account menu (desktop or mobile), or
**Edit my profile** in Settings. Signing in after opening `/profile` returns to it.

## Setup and storage

Apply `supabase/migrations/022_member_profiles.sql` to each target environment
before deploying the code. It has been applied to the connected Healthspan
Supabase project. The migration adds a separate `public.member_profiles` table;
it does not modify existing user credentials, names, or account roles.

Profiles are private to their owner for this feature. Public Community profile
visibility needs a separate approved policy when Community is built. No
service-role key is required in the app. `.env.local` uses the existing public
Supabase URL/key and remains excluded from Git.

`GET /api/profile` reads the authenticated member's profile and returns sensible
defaults before the first save. `PATCH /api/profile` accepts only `displayName`,
`introduction`, and `interests`; it obtains the owner ID from the validated
Supabase session, validates input, and checks the request origin. Both responses
are private and uncached. Row-level policies independently limit reads/writes
to the owner; anonymous users have no table access.

## Verification

- Run `node --experimental-strip-types scripts/test-member-profile.mjs` using
  Node 22. All 27 checks passed: normalization, optional fields, limits, invalid
  interests, duplicates, attempted owner/role/email injection, and local and
  production origin handling.
- Run `scripts/test-member-profile-permissions.sql` in Supabase as postgres.
  It checks actual authenticated owner save/read/update, the database length
  constraint, cross-owner access denial, and anonymous denial. Test writes are
  rolled back and existing accounts are not changed.
- Run `npx tsc --noEmit` and lint the changed files.
- Browser acceptance: sign in, edit all three fields, save, refresh, verify
  persistence, discard a subsequent edit, select five interests, test keyboard
  controls and a narrow screen. No other member's profile should be accessible.

Verified on November 9, 2026: actual Supabase save and refresh persistence,
discard, interest limits, keyboard focus from name to introduction, and a 390px
mobile viewport with no horizontal overflow. Original profile values were
restored after browser testing. The live database permission test, TypeScript,
targeted lint, and the production build also passed. The production build was
run from the configured VS Code launch because the restricted shell build could
not complete its compilation step.

Keep the existing account-role policy audit on the project backlog; the new
profile table deliberately has no role or credential fields.

Typography was subsequently adjusted at Kunj's request to match the existing
site: 16px body and input text, 14–15px labels/help/actions, 20px card headings,
and a 28–32px page heading at the normal root size. Sizes use rem units so the
existing font-size preference still scales them. Focus indicators and at least
48px interactive targets were retained.
