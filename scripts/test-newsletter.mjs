import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";
import { validateNewsletterPreference } from "../lib/newsletter.ts";
import { isProfileRequestOrigin } from "../lib/memberProfile.ts";

const require = createRequire(import.meta.url);
const { NextResponse } = require("next/server");
let checks = 0;
function check(actual, expected) { assert.deepEqual(actual, expected); checks++; }
for (const subscribed of [true, false]) check(validateNewsletterPreference({ subscribed }).data, { subscribed });
for (const input of [null, [], {}, "true", { subscribed: "false" }, { subscribed: 1 },
  { subscribed: null }, { subscribed: true, user_id: "someone-else" },
  { subscribed: false, role: "admin" }, { subscribed: true, consent_given_at: "forged" },
  { subscribed: true, email: "other@example.invalid" }]) {
  check(Boolean(validateNewsletterPreference(input).error), true);
}

const source = readFileSync(new URL("../app/api/newsletter-preference/route.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
async function route(method, { authenticated = true, origin = "http://localhost:3000", body = { subscribed: true }, databaseError = false } = {}) {
  const writes = [];
  const filters = [];
  const tables = [];
  const row = { subscribed: false, updated_at: "2026-11-09T12:00:00Z" };
  const client = {
    auth: { getUser: async () => ({ data: { user: authenticated ? { id: "owner" } : null }, error: null }) },
    from(table) {
      tables.push(table);
      const query = {
        select() { return query; },
        update(patch) { writes.push(patch); Object.assign(row, patch); return query; },
        eq(column, value) { filters.push([column, value]); return query; },
        async single() { return databaseError ? { data: null, error: { code: "fixture" } } : { data: row, error: null }; },
      };
      return query;
    },
  };
  const exports = {};
  vm.runInNewContext(compiled, { exports, console, require(name) {
    if (name === "next/server") return { NextResponse };
    if (name === "@/utils/supabase/server") return { createClient: async () => client };
    if (name === "@/lib/memberProfile") return { isProfileRequestOrigin };
    if (name === "@/lib/newsletter") return { validateNewsletterPreference };
    throw new Error(`Unexpected import: ${name}`);
  } });
  const request = new Request("http://localhost:3000/api/newsletter-preference", {
    method, headers: { host: "localhost:3000", ...(origin ? { origin } : {}) },
    ...(method === "PATCH" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
  });
  const response = await exports[method](request);
  return { response, payload: await response.json(), writes, filters, tables };
}

let result = await route("GET");
check(result.response.status, 200);
check(result.payload.preference.subscribed, false);
check(result.filters, [["user_id", "owner"]]);
check(result.writes, []);
check(result.response.headers.get("Cache-Control"), "private, no-store");
for (const method of ["GET", "PATCH"]) {
  result = await route(method, { authenticated: false });
  check(result.response.status, 401);
  check(result.tables.length, 0);
  check(result.response.headers.get("Cache-Control"), "private, no-store");
}
for (const subscribed of [true, false]) {
  result = await route("PATCH", { body: { subscribed } });
  check(result.response.status, 200);
  check(result.payload.preference.subscribed, subscribed);
  check(JSON.stringify(result.writes), JSON.stringify([{ subscribed }]));
  check(result.tables, ["newsletter_preferences"]);
  check(result.filters, [["user_id", "owner"]]);
}
for (const origin of ["https://unrelated.example", null]) {
  result = await route("PATCH", { origin });
  check(result.response.status, 403);
  check(result.writes.length, 0);
}
for (const body of [{ subscribed: "true" }, { subscribed: true, user_id: "victim" }, "{broken", "x".repeat(1001)]) {
  result = await route("PATCH", { body });
  check(result.response.status, typeof body === "string" && body.length > 1000 ? 413 : 400);
  check(result.writes.length, 0);
}
for (const method of ["GET", "PATCH"]) {
  result = await route(method, { databaseError: true });
  check(result.response.status, 500);
  check(typeof result.payload.error, "string");
  check(result.response.headers.get("Cache-Control"), "private, no-store");
}
console.log(`Newsletter validation and actual API handlers: ${checks} checks passed. No live requests or account changes.`);
