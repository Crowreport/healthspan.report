export const AUTH_PASSWORD_MIN_LENGTH = 6;
export type EmailFlow = "signup" | "recovery";

export function authCallbackUrl(origin: string, flow: EmailFlow) {
  const url = new URL("/api/auth/confirm", origin);
  url.searchParams.set("flow", flow);
  return url.toString();
}

export function safeAuthReturnPath(value: string | null, fallback = "/") {
  if (!value || !value.startsWith("/") || value.startsWith("//") ||
      /[\\\u0000-\u001f\u007f]/.test(value) || /%5c|%0[ad]/i.test(value)) return fallback;
  try {
    const base = "https://healthspan.invalid";
    const url = new URL(value, base);
    return url.origin === base ? `${url.pathname}${url.search}${url.hash}` : fallback;
  } catch {
    return fallback;
  }
}

export function callbackFlow(params: URLSearchParams): EmailFlow {
  return params.get("flow") === "recovery" || params.get("type") === "recovery" ? "recovery" : "signup";
}

export function callbackDestination(params: URLSearchParams) {
  return callbackFlow(params) === "recovery" ? "/reset-password"
    : safeAuthReturnPath(params.get("next"), "/login?message=email-verified");
}

export function callbackFailure(params: URLSearchParams) {
  return callbackFlow(params) === "recovery" ? "/reset-password?error=invalid-link"
    : "/login?message=verification-error";
}

export function passwordValidation(password: string, confirmation: string) {
  if (password.length < AUTH_PASSWORD_MIN_LENGTH) return `Password must be at least ${AUTH_PASSWORD_MIN_LENGTH} characters.`;
  if (password !== confirmation) return "Passwords don't match.";
  return "";
}

export function authEmailError(error: { code?: string; message?: string } | null) {
  if (error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit" || /rate limit/i.test(error?.message || "")) {
    return "We have reached the email sending limit. Please try again later.";
  }
  return "We could not send the email right now. Please try again shortly.";
}
