# Password recovery session fix

## Cause and change

The installed auth-js 2.91.0 schedules its `SIGNED_IN` notification with
`setTimeout` after `exchangeCodeForSession()` returns. SSR 0.8.0 persists cookies
in its auth-state subscriber, so a successful token response does not yet mean
the callback has session cookies.

The confirmation route waits for its cookie adapter to receive nonempty session
cookies, excluding the PKCE verifier, before constructing the redirect. A
five-second timeout fails to the existing unavailable-link page. The timer is
cleared, all pending cookie chunks are attached to the redirect response, and
`Cache-Control: private, no-store` is retained. Dependencies, confirmation
settings, email limits, and database permissions are unchanged.

## Desktop verification

Applied the final callback and auth regression script from the original checkout
to `C:\Users\kunjp\Desktop\healthspan.report` on November 9, 2026, after reviewing
both diffs. The prior Desktop files were backed up under
`node_modules/.cache/healthspan-local-checks/`. Existing profile and account work
was preserved, and the original checkout was retained.

Using Node 22.23.4 from the Desktop working directory:

- Auth regression: all 44 checks passed, including actual installed Supabase SDK,
  SSR helper, and Next response cookies with a fake HTTP transport. It reproduces
  the previous missing-cookie failure and verifies a new client can recover the
  authenticated user from the fixed callback's cookies.
- Member profile validation: all 27 checks passed.
- TypeScript and targeted ESLint on the two changed code files passed.
- A fresh production build passed through the Desktop VS Code launch on Node 22.

The regression tests send no real emails and change no passwords.

## Live browser verification

**Current status — November 9, 2026:** Kunj personally tested password recovery
and reported that it works. The local recovery feature is now user-confirmed.
This supersedes the earlier email-quota blocker described below. No repeat
password change was performed by the assistant, and no password, email token,
or session value was recorded.

The previous Desktop server was stopped, and the fixed application was started
through the Desktop VS Code launch using Node 22. Its startup output confirmed
`C:\Users\kunjp\Desktop\healthspan.report` as the project directory.

In Chrome, using `http://localhost:3000` consistently:

- The existing signed-in account could open its protected profile.
- Signing out succeeded. Opening `/profile` afterward redirected to
  `/login?redirectedFrom=%2Fprofile`.
- `/reset-password?error=invalid-link` showed the unavailable-link guidance and
  exposed no new-password form.
- Exactly one fresh password-recovery request was submitted for the user's
  existing account on November 9, 2026. The app reported: "We have reached the
  email sending limit. Please try again later."

At that stage, no automatic repeat recovery request was made. The cookie-wait
fix passed the actual-SDK regression, but the quota response prevented the
assistant's live email test from completing. Restarting the server does not
reset the email quota.

On the user's subsequent explicit request, the Desktop server was stopped and
started again. Startup confirmed the same Desktop project directory. One new
recovery request after that restart again received the email-limit message.
Gmail still showed only the previous reset emails, with no fresh message from
this attempt. No password was entered or changed during those assistant-led
attempts. Kunj subsequently completed his own successful recovery test, as
recorded above.

For future regression tests, use `http://localhost:3000` consistently, request
one fresh link, open it in the same browser, and check the form before and after
refresh. The user must personally enter, confirm, and submit their new password,
then sign in. Never record credentials or email/session tokens.

Production Resend SMTP and sender-domain verification remain separate work;
the successful local recovery test does not configure that production service.

No push or deployment is authorized for this task.
