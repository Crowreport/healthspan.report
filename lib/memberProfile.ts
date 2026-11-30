export const PROFILE_INTERESTS = [
  "Healthy aging", "Nutrition", "Fitness", "Sleep", "Mental wellbeing",
  "Research", "Caregiving", "Community",
] as const;

export const DISPLAY_NAME_LIMIT = 60;
export const INTRODUCTION_LIMIT = 500;
export const INTEREST_LIMIT = 5;

export interface MemberProfileInput {
  displayName: string;
  introduction: string;
  interests: string[];
}

export interface MemberProfile extends MemberProfileInput {
  updatedAt: string | null;
}

export function isProfileRequestOrigin(requestUrl: string, host: string | null, origin: string | null) {
  try {
    const expected = new URL(requestUrl);
    expected.host = host || expected.host;
    return origin === expected.origin;
  } catch {
    return false;
  }
}

export function validateMemberProfile(input: unknown):
  | { data: MemberProfileInput; error?: never }
  | { error: string; data?: never } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Please provide your profile details." };
  }
  const value = input as Record<string, unknown>;
  if (Object.keys(value).some((key) => !["displayName", "introduction", "interests"].includes(key))) {
    return { error: "Only your display name, introduction, and interests can be changed here." };
  }
  if (typeof value.displayName !== "string" || !value.displayName.trim()) {
    return { error: "Please enter a display name." };
  }
  const displayName = value.displayName.trim();
  if (displayName.length > DISPLAY_NAME_LIMIT) {
    return { error: `Your display name must be ${DISPLAY_NAME_LIMIT} characters or fewer.` };
  }
  if (typeof value.introduction !== "string" || value.introduction.trim().length > INTRODUCTION_LIMIT) {
    return { error: `Your introduction must be ${INTRODUCTION_LIMIT} characters or fewer.` };
  }
  if (!Array.isArray(value.interests) || value.interests.length > INTEREST_LIMIT ||
      value.interests.some((interest) => typeof interest !== "string" ||
        !(PROFILE_INTERESTS as readonly string[]).includes(interest))) {
    return { error: `Choose up to ${INTEREST_LIMIT} interests from the list.` };
  }
  if (new Set(value.interests).size !== value.interests.length) {
    return { error: "Please select each interest only once." };
  }
  const selectedInterests = value.interests;
  return { data: {
    displayName,
    introduction: value.introduction.trim(),
    interests: PROFILE_INTERESTS.filter((interest) => selectedInterests.includes(interest)),
  } };
}
