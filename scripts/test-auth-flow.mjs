import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";
import { createServerClient } from "@supabase/ssr";
import { authCallbackUrl, safeAuthReturnPath, callbackDestination, callbackFailure,
  passwordValidation, authEmailError } from "../lib/authFlow.ts";

let checks = 0;
function check(actual, expected) { assert.deepEqual(actual, expected); checks++; }
check(authCallbackUrl("http://127.0.0.1:3000", "signup"), "http://127.0.0.1:3000/api/auth/confirm?flow=signup");
check(authCallbackUrl("http://localhost:3000", "recovery"), "http://localhost:3000/api/auth/confirm?flow=recovery");
check(authCallbackUrl("https://healthspan-report.vercel.app", "recovery"), "https://healthspan-report.vercel.app/api/auth/confirm?flow=recovery");
for (const value of ["https://evil.example", "//evil.example", "/\\evil.example", "/%5cevil.example", "javascript:alert(1)", "/\n/evil.example", null]) check(safeAuthReturnPath(value), "/");
check(safeAuthReturnPath("/profile?tab=about"), "/profile?tab=about");
check(callbackDestination(new URLSearchParams("flow=recovery&next=https://evil.example")), "/reset-password");
check(callbackDestination(new URLSearchParams("type=recovery")), "/reset-password");
check(callbackDestination(new URLSearchParams("next=//evil.example")), "/login?message=email-verified");
check(callbackFailure(new URLSearchParams("flow=recovery")), "/reset-password?error=invalid-link");
check(passwordValidation("abcdef", "abcdef"), "");
check(!!passwordValidation("short", "short"), true);
check(!!passwordValidation("abcdef", "different"), true);
check(authEmailError({ code: "over_email_send_rate_limit" }).includes("limit"), true);

// Run the actual route handler with isolated Supabase and Next response stubs.
// Verify session chunks survive the redirect, as well as link/error routing.
const source = readFileSync(new URL("../app/api/auth/confirm/route.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
async function runRoute(query, outcome = "success") {
  const calls = [];
  let cookieAdapter;
  const auth = Object.fromEntries(["exchangeCodeForSession", "verifyOtp"].map((method) => [method, async (argument) => {
    calls.push([method, argument]);
    if (outcome === "throw") throw new Error("Network failure");
    if (outcome === "success") cookieAdapter.setAll([
      { name: "session.0", value: "first-chunk", options: { path: "/", sameSite: "lax" } },
      { name: "session.1", value: "second-chunk", options: { path: "/", sameSite: "lax" } },
      { name: "code-verifier", value: "", options: { path: "/", maxAge: 0 } },
    ]);
    return outcome === "success" ? { data: { session: { user: { id: "test" } } }, error: null } : { data: { session: null }, error: new Error("Expired link") };
  }]));
  const exports = {};
  const context = { exports, URL, Map, console, setTimeout, clearTimeout, process: { env: {} }, require(name) {
    if (name === "next/server") return { NextResponse: { redirect(url) {
      return { path: url.pathname + url.search, savedCookies: [], cookies: { set(...cookie) { this.target.push(cookie); }, target: [] }, headers: new Map() };
    } } };
    if (name === "@supabase/ssr") return { createServerClient(_url, _key, options) { cookieAdapter = options.cookies; return { auth }; } };
    if (name === "@/lib/authFlow") return { callbackDestination, callbackFailure };
    throw new Error(`Unexpected import ${name}`);
  } };
  vm.runInNewContext(compiled, context);
  const response = await exports.GET({ url: `http://localhost:3000/api/auth/confirm?${query}`, cookies: { getAll: () => [] } });
  return { path: response.path, calls, cookies: response.cookies.target, headers: response.headers };
}
let result = await runRoute("code=test-code&flow=signup");
check(result.path, "/login?message=email-verified");
check(result.calls[0][0], "exchangeCodeForSession");
check(result.cookies.map((cookie) => cookie[0]), ["session.0", "session.1", "code-verifier"]);
check(result.cookies[2][2].maxAge, 0);
check(result.headers.get("Cache-Control"), "private, no-store");
result = await runRoute("code=test-code&flow=recovery");
check(result.path, "/reset-password");
result = await runRoute("token_hash=test-hash&type=recovery");
check(result.path, "/reset-password");
check(result.calls[0][0], "verifyOtp");
check(result.calls[0][1].type, "recovery");
for (const outcome of ["expired", "throw"]) {
  result = await runRoute("code=test-code&flow=recovery", outcome);
  check(result.path, "/reset-password?error=invalid-link");
}
for (const query of ["", "code=x&token_hash=y&type=email", "token_hash=x&type=invite", "code=x&error=access_denied"]) {
  result = await runRoute(query);
  check(result.path, "/login?message=verification-error");
  check(result.calls.length, 0);
}
result = await runRoute("code=test&next=https://evil.example");
check(result.path, "/login?message=email-verified");
console.log(`Auth flow: ${checks} checks passed using the actual callback handler.`);

// Real installed auth-js + SSR + Next cookies, with only the HTTP transport
// replaced. This catches async SIGNED_IN persistence that auth stubs missed.
const require = createRequire(import.meta.url);
const { NextRequest, NextResponse } = require("next/server");
const fixtureUrl = "https://auth-fixture.supabase.co";
const fixtureUser = { id: "00000000-0000-0000-0000-000000000001", aud: "authenticated", email: "test@example.invalid", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
const encode = (data) => Buffer.from(JSON.stringify(data)).toString("base64url");
const accessToken = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: fixtureUser.id, exp: Math.floor(Date.now() / 1000) + 3600, aud: "authenticated", role: "authenticated" })}.${Buffer.from("fixture").toString("base64url")}`;
const transport = async (url) => {
  if (String(url).startsWith(`${fixtureUrl}/auth/v1/token?`)) return Response.json({ access_token: accessToken, refresh_token: "fixture-refresh", token_type: "bearer", expires_in: 3600, user: fixtureUser });
  if (String(url) === `${fixtureUrl}/auth/v1/user`) return Response.json(fixtureUser);
  throw new Error("Unexpected fixture HTTP request");
};
async function realCallback(routeSource) {
  const exports = {};
  const code = ts.transpileModule(routeSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  vm.runInNewContext(code, { exports, URL, Map, setTimeout, clearTimeout, console,
    process: { env: { NEXT_PUBLIC_SUPABASE_URL: fixtureUrl, NEXT_PUBLIC_SUPABASE_ANON_KEY: "fixture-key" } },
    require(name) {
      if (name === "next/server") return { NextResponse };
      if (name === "@/lib/authFlow") return { callbackDestination, callbackFailure };
      if (name === "@supabase/ssr") return { createServerClient(url, key, options) { return createServerClient(url, key, { ...options, global: { fetch: transport } }); } };
      throw new Error(`Unexpected fixture import ${name}`);
    },
  });
  return exports.GET(new NextRequest("http://localhost:3000/api/auth/confirm?code=fixture&flow=recovery", {
    headers: { cookie: `sb-auth-fixture-auth-token-code-verifier=base64-${encode("fixture-verifier/recovery")}` },
  }));
}
const waitStart = source.indexOf("      if (verified) {");
const waitEnd = source.indexOf("\n    } catch {", waitStart);
assert(waitStart !== -1 && waitEnd > waitStart);
const oldResponse = await realCallback(source.slice(0, waitStart) + source.slice(waitEnd));
check(oldResponse.cookies.getAll().some((cookie) => cookie.name === "sb-auth-fixture-auth-token" && !!cookie.value), false);
const fixedResponse = await realCallback(source);
check(fixedResponse.headers.get("location"), "http://localhost:3000/reset-password");
const sessionCookies = fixedResponse.cookies.getAll().filter((cookie) => cookie.value && !cookie.name.endsWith("-code-verifier"));
check(sessionCookies.length > 0, true);
const recovered = createServerClient(fixtureUrl, "fixture-key", { global: { fetch: transport }, cookies: {
  getAll: () => sessionCookies,
  setAll: () => {},
} });
const { data: recoveredUser, error: recoveryError } = await recovered.auth.getUser();
check(recoveryError, null);
check(recoveredUser.user.id, fixtureUser.id);
console.log("Real SDK regression: reproduced missing cookies before the fix; recovered the verified user from callback cookies after the fix.");
console.log(`Total auth checks: ${checks}. No real emails, accounts or passwords were used.`);
