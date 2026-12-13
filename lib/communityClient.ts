import { createClient } from "@/utils/supabase/client";
import type { CommunityStore, DiscussionMessage } from "./community";

const messageFields = "id,group_id,parent_id,author_id,author_name,body,created_at";

function check(error: { code?: string } | null, message: string) {
  if (error) throw new Error(message);
}

export function createCommunityStore(): CommunityStore {
  const db = createClient();

  return {
    async groups(member) {
      const [groups, hosts, counts, memberships] = await Promise.all([
        db.from("community_groups").select("id,name,description").eq("is_active", true).order("name"),
        db.rpc("community_group_host_names"),
        db.rpc("group_member_counts"),
        db.from("group_memberships").select("group_id").eq("user_id", member.id),
      ]);
      for (const result of [groups, hosts, counts, memberships]) {
        check(result.error, "Couldn’t load Community Groups. Please try again.");
      }
      const hostNames = new Map<string, string[]>();
      for (const host of (hosts.data ?? []) as { group_id: string; display_name: string }[]) {
        hostNames.set(host.group_id, [...(hostNames.get(host.group_id) ?? []), host.display_name]);
      }
      const memberCounts = new Map(
        ((counts.data ?? []) as { group_id: string; member_count: number }[]).map((count) =>
          [count.group_id, Number(count.member_count)]),
      );
      const joined = new Set((memberships.data ?? []).map((row) => row.group_id));
      return (groups.data ?? []).map((group) => ({
        ...group,
        hosts: hostNames.get(group.id) ?? [],
        memberCount: memberCounts.get(group.id) ?? 0,
        joined: joined.has(group.id),
      }));
    },
    async messages(_member, group) {
      const posts = await db.from("community_messages").select(messageFields)
        .eq("group_id", group.id).is("parent_id", null).is("removed_at", null)
        .order("created_at", { ascending: false }).order("id").limit(25);
      check(posts.error, "Couldn’t load the discussion.");
      if (!posts.data?.length) return [];
      const replies = await db.from("community_messages").select(messageFields)
        .eq("group_id", group.id).in("parent_id", posts.data.map((post) => post.id))
        .is("removed_at", null).order("created_at").order("id").limit(200);
      check(replies.error, "Couldn’t load the replies.");
      return [...posts.data, ...(replies.data ?? [])] as DiscussionMessage[];
    },
    async membership(member, group, join) {
      const result = join
        ? await db.from("group_memberships").insert({ group_id: group.id, user_id: member.id })
        : await db.from("group_memberships").delete().eq("group_id", group.id).eq("user_id", member.id);
      if (join && result.error?.code === "23505") return;
      check(result.error, join ? "Couldn’t join this group." : "Couldn’t leave this group.");
    },
    async createGroup(_member, name, description) {
      const { error } = await db.rpc("create_community_launch_group", { group_name: name, group_description: description });
      check(error, "Couldn’t create the group. Save your member profile first so you can be listed as the host.");
    },
    async post(_member, group, body, parent, id) {
      const { error } = await db.from("community_messages").insert({
        id, group_id: group.id, parent_id: parent, body,
      });
      if (error?.code === "23505") {
        const existing = await db.from("community_messages").select("id").eq("id", id).maybeSingle();
        if (existing.data) return;
      }
      check(error, "Couldn’t publish your message. Your draft is still here.");
    },
    async edit(_member, message, body) {
      const { error, data } = await db.from("community_messages").update({ body })
        .eq("id", message.id).select("id").maybeSingle();
      if (error || !data) throw new Error("Couldn’t save your edit.");
    },
    async remove(_member, messageId) {
      const { error } = await db.rpc("remove_community_message", { message_id: messageId });
      check(error, "Couldn’t remove the message.");
    },
    async report(_member, message, reason) {
      const { error } = await db.from("community_reports").insert({ message_id: message.id, reason });
      if (error?.code === "23505") throw new Error("You already reported this message.");
      check(error, "Couldn’t send the report.");
    },
    async reports() {
      const { error, data } = await db.rpc("open_community_reports");
      check(error, "Couldn’t load the moderation queue.");
      return ((data ?? []) as { id: string; message_id: string; reason: string; body: string; author_name: string }[])
        .map((row) => ({ id: row.id, messageId: row.message_id, reason: row.reason, body: row.body, author: row.author_name }));
    },
    async dismiss(_member, reportId) {
      const { error } = await db.rpc("dismiss_community_report", { report_id: reportId });
      check(error, "Couldn’t dismiss the report.");
    },
  };
}
