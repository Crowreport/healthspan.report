import type { CommunityMember, CommunityStore, DiscussionMessage, Group, Report } from "./community";

export const demoMembers: CommunityMember[] = [
  { id: "alex", name: "Alex Morgan", moderator: false },
  { id: "jamie", name: "Jamie Chen", moderator: false },
  { id: "sam", name: "Sam Rivera", moderator: true },
];

const key = "healthspan-community-demo-v1";
type DemoData = {
  groups: Omit<Group, "joined" | "memberCount">[];
  members: Record<string, string[]>;
  messages: DiscussionMessage[];
  reports: (Report & { reporter: string; open: boolean })[];
};

function initialData(): DemoData {
  return {
    groups: [
      { id: "healthy-aging", name: "Healthy Aging", description: "Share the everyday habits that help you feel your best as you age.", hosts: ["Sam Rivera"] },
      { id: "movement", name: "Movement & Mobility", description: "Encourage each other to move comfortably and stay active.", hosts: ["Jamie Chen"] },
      { id: "nutrition", name: "Food & Nutrition", description: "Swap meal ideas and talk about changes that fit your life.", hosts: ["Alex Morgan"] },
    ],
    members: { "healthy-aging": ["sam"], movement: ["jamie"], nutrition: ["alex"] },
    messages: [{
      id: "welcome", group_id: "healthy-aging", parent_id: null, author_id: "sam",
      author_name: "Sam Rivera", body: "Welcome! What’s one small habit you’re working on this week?",
      created_at: new Date().toISOString(),
    }],
    reports: [],
  };
}

function read(): DemoData {
  const saved = window.localStorage.getItem(key);
  return saved ? JSON.parse(saved) as DemoData : initialData();
}

function update(change: (data: DemoData) => void) {
  const data = read();
  change(data);
  window.localStorage.setItem(key, JSON.stringify(data));
}

export function resetCommunityDemo() {
  window.localStorage.removeItem(key);
}

export const demoCommunityStore: CommunityStore = {
  async groups(member) {
    const { groups, members } = read();
    return groups.map((group) => ({
      ...group, joined: members[group.id].includes(member.id), memberCount: members[group.id].length,
    }));
  },
  async messages(member, group) {
    const data = read();
    return member.moderator || data.members[group.id].includes(member.id)
      ? data.messages.filter((message) => message.group_id === group.id).reverse()
      : [];
  },
  async membership(member, group, join) {
    update((data) => {
      const members = new Set(data.members[group.id]);
      if (join) members.add(member.id);
      else members.delete(member.id);
      data.members[group.id] = [...members];
    });
  },
  async createGroup(member, name, description) {
    if (!member.moderator) throw new Error("Only moderators can create groups.");
    update((data) => {
      const id = crypto.randomUUID();
      data.groups.push({ id, name, description, hosts: [member.name] });
      data.members[id] = [member.id];
    });
  },
  async post(member, group, body, parent, id) {
    update((data) => {
      if (!data.members[group.id].includes(member.id)) throw new Error("Join the group before posting.");
      if (parent && !data.messages.some((message) => message.id === parent && message.group_id === group.id && !message.parent_id)) {
        throw new Error("This discussion is no longer available.");
      }
      if (data.messages.some((message) => message.id === id)) return;
      data.messages.push({
        id, group_id: group.id, parent_id: parent, author_id: member.id, author_name: member.name,
        body, created_at: new Date().toISOString(),
      });
    });
  },
  async edit(member, message, body) {
    update((data) => {
      const target = data.messages.find((item) => item.id === message.id && item.author_id === member.id);
      if (!target) throw new Error("You can edit only your own messages.");
      target.body = body;
    });
  },
  async remove(member, messageId) {
    update((data) => {
      const message = data.messages.find((item) => item.id === messageId);
      if (!message || (!member.moderator && message.author_id !== member.id)) {
        throw new Error("You don’t have permission to remove this message.");
      }
      data.messages = data.messages.filter((item) => item.id !== messageId && item.parent_id !== messageId);
      for (const report of data.reports) {
        if (!data.messages.some((item) => item.id === report.messageId)) report.open = false;
      }
    });
  },
  async report(member, message, reason) {
    update((data) => {
      if (data.reports.some((report) => report.reporter === member.id && report.messageId === message.id)) {
        throw new Error("You already reported this message.");
      }
      data.reports.push({
        id: crypto.randomUUID(), messageId: message.id, reason, body: message.body,
        author: message.author_name, reporter: member.id, open: true,
      });
    });
  },
  async reports(member) {
    return member.moderator ? read().reports.filter((report) => report.open) : [];
  },
  async dismiss(member, reportId) {
    if (!member.moderator) throw new Error("Only moderators can dismiss reports.");
    update((data) => {
      const report = data.reports.find((item) => item.id === reportId);
      if (report) report.open = false;
    });
  },
};
