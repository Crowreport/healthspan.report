import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { callbackDestination, callbackFailure } from "@/lib/authFlow";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  let verified = false;
  const pendingCookies = new Map<string, { name: string; value: string; options: CookieOptions }>();
  let signalSessionCookies: () => void = () => {};
  const sessionCookiesReady = new Promise<void>((resolve) => { signalSessionCookies = resolve; });
  if (!searchParams.has("error") && (code || tokenHash)) {
    try {
      const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { cookies: {
          getAll: () => request.cookies.getAll(),
          setAll: (cookies) => {
            for (const cookie of cookies) pendingCookies.set(cookie.name, cookie);
            if (cookies.some(({ name, value }) => value && !name.endsWith("-code-verifier"))) signalSessionCookies();
          },
        } },
      );
      if (code && !tokenHash) {
        // Standard Supabase confirmation/recovery emails use PKCE auth codes.
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        verified = !error && !!data.session;
      } else if (tokenHash && !code && (type === "email" || type === "signup" || type === "recovery")) {
        // Also support custom SMTP templates that link directly with TokenHash.
        const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
        verified = !error && !!data.session;
      }
      if (verified) {
        // auth-js 2.91 dispatches SIGNED_IN on a timer. SSR 0.8 persists the
        // session in that subscriber, after exchangeCodeForSession returns.
        // Wait for its cookie write, not just the successful token response.
        let timeout: ReturnType<typeof setTimeout> | undefined;
        try {
          await Promise.race([
            sessionCookiesReady,
            new Promise<never>((_, reject) => {
              timeout = setTimeout(() => reject(new Error("Session cookies were not persisted")), 5000);
            }),
          ]);
        } finally { clearTimeout(timeout); }
      }
    } catch {
      // Expired, used, and cross-browser PKCE links get an actionable error.
      // Do not log authorization codes, token hashes, or session credentials.
      verified = false;
    }
  }
  // Attach every session chunk to the actual redirect response. Keeping this
  // explicit also avoids silently losing writes in a read-only cookie context.
  const response = NextResponse.redirect(new URL(
    verified ? callbackDestination(searchParams) : callbackFailure(searchParams), request.url,
  ));
  pendingCookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
