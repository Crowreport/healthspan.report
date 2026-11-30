import assert from "node:assert/strict";
import { isProfileRequestOrigin, validateMemberProfile } from "../lib/memberProfile.ts";

const valid = { displayName: "Kunj", introduction: "Learning to live well.", interests: ["Fitness", "Nutrition"] };
assert.deepEqual(validateMemberProfile(valid).data, { ...valid, interests: ["Nutrition", "Fitness"] });
assert.equal(validateMemberProfile({ ...valid, displayName: "  Kunj  ", introduction: "  Hello  " }).data.displayName, "Kunj");
assert.equal(validateMemberProfile({ ...valid, introduction: "  Hello  " }).data.introduction, "Hello");
assert.ok(validateMemberProfile({ ...valid, introduction: "", interests: [] }).data);
assert.ok(validateMemberProfile({ ...valid, displayName: "a".repeat(60), introduction: "a".repeat(500) }).data);
for (const input of [
  null, [], "profile", {},
  { ...valid, displayName: "   " },
  { ...valid, displayName: "a".repeat(61) },
  { ...valid, introduction: "a".repeat(501) },
  { ...valid, introduction: 1 },
  { ...valid, interests: "Fitness" },
  { ...valid, interests: ["Unknown"] },
  { ...valid, interests: [null] },
  { ...valid, interests: ["Sleep", "Sleep"] },
  { ...valid, interests: ["Healthy aging", "Nutrition", "Fitness", "Sleep", "Research", "Community"] },
  { ...valid, user_id: "someone-else" },
  { ...valid, role: "admin" },
  { ...valid, email: "different@example.com" },
]) {
  assert.ok(validateMemberProfile(input).error, `Must reject ${JSON.stringify(input)}`);
}
assert.equal(isProfileRequestOrigin("http://localhost:3000/api/profile", "127.0.0.1:3000", "http://127.0.0.1:3000"), true);
assert.equal(isProfileRequestOrigin("http://localhost:3000/api/profile", "localhost:3000", "http://localhost:3000"), true);
assert.equal(isProfileRequestOrigin("https://healthspan-report.vercel.app/api/profile", "healthspan-report.vercel.app", "https://healthspan-report.vercel.app"), true);
assert.equal(isProfileRequestOrigin("http://localhost:3000/api/profile", "127.0.0.1:3000", "https://unrelated.example"), false);
assert.equal(isProfileRequestOrigin("http://localhost:3000/api/profile", "127.0.0.1:3000", null), false);
assert.equal(isProfileRequestOrigin("invalid", "localhost", "http://localhost"), false);
console.log("Member profile validation: 27 checks passed (including identity/role injection and local/production origins).");
