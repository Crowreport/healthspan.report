export interface Group {
  id: string;
  name: string;
  description: string;
  hosts: string[];
  memberCount: number;
  joined: boolean;
}

export interface DiscussionMessage {
  id: string;
  group_id: string;
  parent_id: string | null;
  author_id: string;
  author_name: string;
  body: string;
  created_at: string;
}

export interface Report {
  id: string;
  messageId: string;
  reason: string;
  body: string;
  author: string;
}

export interface CommunityMember {
  id: string;
  name: string;
  moderator: boolean;
}

export interface CommunityStore {
  groups(member: CommunityMember): Promise<Group[]>;
  messages(member: CommunityMember, group: Group): Promise<DiscussionMessage[]>;
  membership(member: CommunityMember, group: Group, join: boolean): Promise<void>;
  createGroup(member: CommunityMember, name: string, description: string): Promise<void>;
  post(member: CommunityMember, group: Group, body: string, parent: string | null, id: string): Promise<void>;
  edit(member: CommunityMember, message: DiscussionMessage, body: string): Promise<void>;
  remove(member: CommunityMember, messageId: string): Promise<void>;
  report(member: CommunityMember, message: DiscussionMessage, reason: string): Promise<void>;
  reports(member: CommunityMember): Promise<Report[]>;
  dismiss(member: CommunityMember, reportId: string): Promise<void>;
}
