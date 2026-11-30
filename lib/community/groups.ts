
import { createClient } from "@/utils/supabase/client";

interface GroupHostRow {
  user_id: string;
  member_profiles: {
    display_name: string | null;
  } | null;
}

interface CommunityGroupRow {
  id: string;
  name: string;
  description: string;
  group_hosts: GroupHostRow[];
}

export interface CommunityGroupSummary {
  id: string;
  name: string;
  description: string;
  host: string;
}

export async function getCommunityGroups():
  Promise<CommunityGroupSummary[]> {

  const supabase = createClient();

  const { data, error } = await supabase
    .from("community_groups")
    .select(`
      id,
      name,
      description,
      group_hosts (
        user_id,
        member_profiles (
          display_name
        )
      )
    `)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(
      `Failed to load community groups: ${error.message}`
    );
  }

  // Temporary mapping until generated database types are available.
  const groups = (data ?? []) as unknown as CommunityGroupRow[];

  return groups.map((group) => {
    const hostNames = group.group_hosts
      .map((host) => host.member_profiles?.display_name?.trim())
      .filter((name): name is string => Boolean(name));

    return {
      id: group.id,
      name: group.name,
      description: group.description,
      host: hostNames.join(", ") || "Host not assigned",
    };
  });
}

const GROUP_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getCommunityGroupById(
  groupId: string
): Promise<CommunityGroupSummary | null> {
  // Groups use UUID identifiers in Supabase.
  if (!GROUP_ID_PATTERN.test(groupId)) {
    return null;
  }

  const supabase = createClient();

  const { data, error } = await supabase
    .from("community_groups")
    .select(`
      id,
      name,
      description,
      group_hosts (
        user_id,
        member_profiles (
          display_name
        )
      )
    `)
    .eq("id", groupId)
    .eq("is_active", true)
    .maybeSingle();

  if (error) {
    throw new Error(
      `Failed to load community group: ${error.message}`
    );
  }

  if (!data) {
    return null;
  }

  const group = data as unknown as CommunityGroupRow;

  const hostNames = group.group_hosts
    .map((host) => host.member_profiles?.display_name?.trim())
    .filter((name): name is string => Boolean(name));

  return {
    id: group.id,
    name: group.name,
    description: group.description,
    host: hostNames.join(", ") || "Host not assigned",
  };
}
