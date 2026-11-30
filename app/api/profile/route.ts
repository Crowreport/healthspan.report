import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { DISPLAY_NAME_LIMIT, isProfileRequestOrigin, validateMemberProfile } from "@/lib/memberProfile";

export const dynamic = "force-dynamic";

const fields = "display_name, introduction, interests, updated_at";
const privateHeaders = { "Cache-Control": "private, no-store" };

function profileResponse(row: { display_name: string; introduction: string; interests: string[]; updated_at: string | null }) {
  return NextResponse.json({ profile: {
    displayName: row.display_name,
    introduction: row.introduction,
    interests: row.interests,
    updatedAt: row.updated_at,
  } }, { headers: privateHeaders });
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Please sign in to view your profile." }, { status: 401, headers: privateHeaders });
  }
  const { data, error } = await supabase.from("member_profiles").select(fields).eq("user_id", user.id).maybeSingle();
  if (error) {
    console.error("[Profile] Read failed", error.code);
    return NextResponse.json({ error: "We could not load your profile. Please try again." }, { status: 500, headers: privateHeaders });
  }
  if (data) return profileResponse(data);
  // Opening the editor does not create a row or change account information.
  const metadataName = user.user_metadata?.first_name || user.user_metadata?.username;
  return profileResponse({
    display_name: typeof metadataName === "string" && metadataName.trim()
      ? metadataName.trim().slice(0, DISPLAY_NAME_LIMIT) : "Member",
    introduction: "", interests: [], updated_at: null,
  });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Your session has ended. Please sign in again; your changes are still in the form." }, { status: 401, headers: privateHeaders });
  }
  // Cookie-authenticated writes must originate from this application.
  // Next's internal request URL can use localhost even when the browser uses
  // 127.0.0.1. The browser's Host header identifies the actual requested site.
  if (!isProfileRequestOrigin(request.url, request.headers.get("host"), request.headers.get("origin"))) {
    return NextResponse.json({ error: "Please save your profile from this website." }, { status: 403, headers: privateHeaders });
  }
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 10000) {
      return NextResponse.json({ error: "Your profile is too long." }, { status: 413, headers: privateHeaders });
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid profile details." }, { status: 400, headers: privateHeaders });
  }
  const result = validateMemberProfile(body);
  if (result.error || !result.data) {
    return NextResponse.json({ error: result.error }, { status: 400, headers: privateHeaders });
  }
  // Identity always comes from the verified Supabase session, never the body.
  const { data, error } = await supabase.from("member_profiles").upsert({
    user_id: user.id,
    display_name: result.data.displayName,
    introduction: result.data.introduction,
    interests: result.data.interests,
  }, { onConflict: "user_id" }).select(fields).single();
  if (error || !data) {
    console.error("[Profile] Save failed", error?.code);
    return NextResponse.json({ error: "Your profile could not be saved. Your changes are still here; please try again." }, { status: 500, headers: privateHeaders });
  }
  return profileResponse(data);
}
