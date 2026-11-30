import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { isProfileRequestOrigin } from "@/lib/memberProfile";
import { validateNewsletterPreference } from "@/lib/newsletter";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const fields = "subscribed, updated_at";

function preferenceResponse(row: { subscribed: boolean; updated_at: string }) {
  return NextResponse.json({ preference: { subscribed: row.subscribed, updatedAt: row.updated_at } }, { headers });
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Please sign in to manage your newsletter preference." }, { status: 401, headers });
  const { data, error } = await supabase.from("newsletter_preferences").select(fields).eq("user_id", user.id).single();
  if (error || !data) return NextResponse.json({ error: "We could not load your newsletter preference. Please try again." }, { status: 500, headers });
  return preferenceResponse(data);
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Your session has ended. Sign in again; your choice is still in the form." }, { status: 401, headers });
  if (!isProfileRequestOrigin(request.url, request.headers.get("host"), request.headers.get("origin"))) {
    return NextResponse.json({ error: "Please save your preference from this website." }, { status: 403, headers });
  }
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 1000) return NextResponse.json({ error: "Please send only your newsletter preference." }, { status: 413, headers });
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid newsletter preference." }, { status: 400, headers });
  }
  const result = validateNewsletterPreference(body);
  if (result.error || !result.data) return NextResponse.json({ error: result.error }, { status: 400, headers });
  // Only this authenticated member's newsletter flag changes. The database
  // stamps consent evidence; the route never writes credentials or accounts.
  const { data, error } = await supabase.from("newsletter_preferences")
    .update(result.data).eq("user_id", user.id).select(fields).single();
  if (error || !data) return NextResponse.json({ error: "Your newsletter preference could not be saved. Your choice is still here; please try again." }, { status: 500, headers });
  return preferenceResponse(data);
}
