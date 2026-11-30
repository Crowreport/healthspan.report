"use client";

import { useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { useUserStore } from "@/store/useUserStore";

// localStorage is presentation state, not proof that a session is still valid.
export default function AuthStateSync() {
  const setProfile = useUserStore((state) => state.setProfile);
  const clearProfile = useUserStore((state) => state.clearProfile);
  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let revision = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function sync() {
      const currentRevision = ++revision;
      try {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (!active || currentRevision !== revision) return;
        if (error || !user) { clearProfile(); return; }
        const { data: profile, error: profileError } = await supabase.from("users")
          .select("username, first_name, last_name, role").eq("id", user.id).single();
        if (!active || currentRevision !== revision) return;
        if (profileError || !profile) { clearProfile(); return; }
        setProfile({ id: user.id, email: user.email || "", username: profile.username,
          firstName: profile.first_name, lastName: profile.last_name,
          role: profile.role === "admin" ? "admin" : "member" });
      } catch {
        if (active && currentRevision === revision) clearProfile();
      }
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") { ++revision; clearProfile(); }
      else if (event !== "INITIAL_SESSION") {
        // Auth callbacks run under the SDK lock; defer further SDK calls.
        clearTimeout(timer);
        timer = setTimeout(() => { void sync(); }, 0);
      }
    });
    void sync();
    return () => { active = false; ++revision; clearTimeout(timer); subscription.unsubscribe(); };
  }, [setProfile, clearProfile]);
  return null;
}
