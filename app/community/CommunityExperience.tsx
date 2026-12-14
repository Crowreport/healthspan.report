"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { CommunityMember, CommunityStore, DiscussionMessage, Group, Report } from "@/lib/community";
import { createCommunityStore } from "@/lib/communityClient";
import { demoCommunityStore, demoMembers } from "@/lib/communityDemo";
import styles from "./community.module.css";
import { useRouter } from "next/navigation";

const messageLimit = 2000;
const formatDate = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium" });

type MessageForm = { message: DiscussionMessage; action: "reply" | "edit" | "report" };

export default function CommunityExperience({
  member,
  demo,
  initialGroupId,
}: {
  member: CommunityMember | null;
  demo: boolean;
  initialGroupId?: string;
}) {
  const [demoId, setDemoId] = useState(demoMembers[0].id);
  const current = demo ? demoMembers.find((entry) => entry.id === demoId)! : member;
  const store = useMemo(() => demo ? demoCommunityStore : current ? createCommunityStore() : null, [demo, current]);
  if (!current || !store) {
    const returnTo = initialGroupId
      ? `/community/${encodeURIComponent(initialGroupId)}`
      : "/community";

    const signInHref =
      `/login?redirectedFrom=${encodeURIComponent(returnTo)}`;
    return <section className={styles.panel}>
      <h2>Find a group that fits you</h2>
      <p>Sign in to browse groups, join a discussion, and see your memberships.</p>
      <Link className={styles.primary} href={signInHref}>
        Sign in to Community
      </Link>
    </section>;
  }

  return (
    <>
      {demo && (
        <div className={styles.demoBar}>
          <div>
            <strong>Meeting demo</strong>
            <p>
              Sample groups and accounts.
              Activity stays in this browser.
            </p>
          </div>

          <label>
            View as
            <select
              value={demoId}
              onChange={(event) => setDemoId(event.target.value)}
            >
              {demoMembers.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                  {entry.moderator ? " (moderator)" : ""}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <CommunityBoard
        key={`${current.id}:${initialGroupId ?? "directory"}`}
        member={current}
        store={store}
        demo={demo}
        initialGroupId={initialGroupId}
      />
    </>
  );

}

function CommunityBoard({
  member,
  store,
  demo,
  initialGroupId,
}: {
  member: CommunityMember;
  store: CommunityStore;
  demo: boolean;
  initialGroupId?: string;
}) {
  const router = useRouter();
  const [groups, setGroups] = useState<Group[]>([]);
  const [messages, setMessages] = useState<DiscussionMessage[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [view, setView] = useState<"groups" | "mine" | "moderation">("groups");
  const [revision, setRevision] = useState(0);
  const [groupLoading, setGroupLoading] = useState(true);
  const [feedLoading, setFeedLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [feedError, setFeedError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const attempt = useRef<{ key: string; id: string } | null>(null);
  const [form, setForm] = useState<MessageForm | null>(null);
  const [response, setResponse] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const listed = view === "mine" ? groups.filter((group) => group.joined) : groups;
  const active = initialGroupId
    ? listed.find((group) => group.id === initialGroupId)
    : listed[0];
  const canRead = Boolean(active && (active.joined || member.moderator));
  const activeId = active?.id;
  const openModeration = view === "moderation";

  useEffect(() => {
    let stale = false;
    store.groups(member).then((data) => {
      if (!stale) { setGroups(data); setLoadError(""); }
    }).catch(() => {
      if (!stale) setLoadError("Couldn’t load the groups. Please try again.");
    }).finally(() => {
      if (!stale) setGroupLoading(false);
    });
    return () => { stale = true; };
  }, [store, member, revision]);

  useEffect(() => {
    if (!openModeration && (!active || !canRead)) return;

    let stale = false;

    const request = openModeration
      ? store.reports(member).then((data) => {
        if (!stale) setReports(data);
      })
      : active
        ? store.messages(member, active).then((data) => {
          if (!stale) setMessages(data);
        })
        : Promise.resolve();

    request
      .then(() => {
        if (!stale) setFeedError("");
      })
      .catch(() => {
        if (stale) return;

        setFeedError(
          openModeration
            ? "Couldn’t load reports."
            : "Couldn’t load this discussion."
        );

        if (openModeration) {
          setReports([]);
        } else {
          setMessages([]);
        }
      })
      .finally(() => {
        if (!stale) setFeedLoading(false);
      });

    return () => {
      stale = true;
    };
  }, [store, member, active, canRead, revision, openModeration, view]);



  async function act(operation: () => Promise<void>, success: string) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setActionError("");
    setNotice("");
    try {
      await operation();
      setFeedLoading(true);
      setRevision((value) => value + 1);
      setNotice(success);
      return true;
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      return false;
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }

  function selectView(next: typeof view) {
    if (next === view) return;
    setView(next);
    setFeedError("");
    setActionError("");
    setNotice("");
    setForm(null);
    setShowCreate(false);
    setFeedLoading(true);
  }


  function selectGroup(group: Group) {
    if (initialGroupId === group.id) return;

    router.push(
      `/community/${encodeURIComponent(group.id)}${demo ? "?demo=1" : ""
      }`
    );
  }


  async function publish(group: Group, body: string, parent: string | null) {
    const value = body.trim();
    if (!value || value.length > messageLimit) return false;
    const key = [group.id, parent ?? "", value].join("\0");
    if (attempt.current?.key !== key) attempt.current = { key, id: crypto.randomUUID() };
    const { id } = attempt.current;
    const posted = await act(() => store.post(member, group, value, parent, id), parent ? "Reply posted." : "Post published.");
    if (posted) attempt.current = null;
    return posted;
  }

  async function submitPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!active || !await publish(active, drafts[active.id] ?? "", null)) return;
    setDrafts((values) => ({ ...values, [active.id]: "" }));
  }

  async function submitResponse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || !active || !response.trim()) return;
    const { action, message } = form;
    const body = response.trim();
    const completed = action === "reply" ? await publish(active, body, message.id)
      : action === "edit" ? await act(() => store.edit(member, message, body), "Edit saved.")
        : await act(() => store.report(member, message, body), "Report sent to the moderators.");
    if (completed) setForm(null);
  }

  function openForm(action: MessageForm["action"], message: DiscussionMessage) {
    setResponse(action === "edit" ? message.body : "");
    setActionError("");
    setNotice("");
    setForm({ action, message });
  }

  async function submitGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const name = String(values.get("name") ?? "").trim();
    const description = String(values.get("description") ?? "").trim();
    if (!name) return;
    if (await act(() => store.createGroup(member, name, description), "Group created.")) setShowCreate(false);
  }

  const visibleMessages = messages.filter((message) => message.group_id === activeId);
  const roots = visibleMessages.filter((message) => !message.parent_id);

  return <>
    <div className={styles.toolbar} aria-label="Community views">
      <button aria-pressed={view === "groups"} onClick={() => selectView("groups")}>All groups</button>
      <button aria-pressed={view === "mine"} onClick={() => selectView("mine")}>My groups</button>
      {member.moderator && <button aria-pressed={view === "moderation"} onClick={() => selectView("moderation")}>Moderation</button>}
      {!demo && <Link href="/profile" className={styles.profileLink}>My profile</Link>}
    </div>
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {actionError && <p className={styles.error} role="alert">{actionError}</p>}
    {(loadError || feedError) && <div className={styles.error} role="alert">
      {feedError || loadError} <button className={styles.small} onClick={() => {
        setFeedLoading(true);
        setFeedError("");
        setRevision((value) => value + 1);
      }}>Try again</button>
    </div>}
    {openModeration ? <section className={styles.panel}>
      <h2>Reports to review</h2>
      {feedLoading ? <p>Loading reports…</p> : !reports.length && !feedError ? <p>No open reports.</p> : null}
      {!feedLoading && !feedError && reports.map((report) => <article className={styles.thread} key={report.id}>
        <h3>Message by {report.author}</h3>
        <p className={styles.messageBody}>{report.body}</p>
        <p><strong>Report:</strong> {report.reason}</p>
        <div className={styles.actions}>
          <button className={styles.secondary} disabled={busy} onClick={() => void act(() => store.dismiss(member, report.id), "Report dismissed.")}>Dismiss report</button>
          <button className={styles.primary} disabled={busy} onClick={() => {
            if (window.confirm("Remove the reported message from the group?")) void act(() => store.remove(member, report.messageId), "Reported message removed.");
          }}>Remove message</button>
        </div>
      </article>)}
    </section> : <div className={styles.board}>
      <aside className={styles.directory} aria-label={view === "mine" ? "My groups" : "Group directory"}>
        <h2>{view === "mine" ? "My groups" : "Browse groups"}</h2>
        {groupLoading && <p role="status">Loading groups…</p>}
        {!groupLoading && !loadError && !listed.length && <p>{view === "mine" ? "Groups you join will show up here." : "There are no groups to browse yet."}</p>}
        <ul>
          {listed.map((group) => <li key={group.id}>
            <button className={styles.groupCard} aria-pressed={group.id === activeId} onClick={() => selectGroup(group)}>
              <strong>{group.name}</strong>
              <span>{group.memberCount} {group.memberCount === 1 ? "member" : "members"}{group.joined ? " · Joined" : ""}</span>
            </button>
          </li>)}
        </ul>
        {member.moderator && view === "groups" && <button className={styles.secondary} onClick={() => setShowCreate(!showCreate)}>
          {showCreate ? "Close group form" : "Create a group"}
        </button>}
        {showCreate && <form className={styles.form} onSubmit={submitGroup}>
          <label>Group name<input name="name" maxLength={100} required /></label>
          <label>Description<textarea name="description" maxLength={500} rows={3} required /></label>
          <button className={styles.primary} disabled={busy}>Create group</button>
        </form>}
      </aside>
      {!groupLoading &&
        !loadError &&
        initialGroupId &&
        view === "groups" &&
        !groups.some((group) => group.id === initialGroupId) && (
          <section className={styles.panel}>
            <h2>Group unavailable</h2>
            <p>
              This group was not found or is not available
              to your account.
            </p>
          </section>
        )}
      {!groupLoading &&
        !loadError &&
        view === "mine" &&
        listed.length > 0 &&
        !active && (
          <section className={styles.panel}>
            <h2>Select a group</h2>
            <p>Choose one of your joined groups from the list.</p>
          </section>
        )}
      {active && <section className={styles.panel} aria-label={active.name}>
        <div className={styles.groupHeader}>
          <div><h2>{active.name}</h2><p>{active.description}</p>
            <p className={styles.meta}>{active.hosts.length ? `Hosted by ${active.hosts.join(", ")}` : "Host to be announced"}</p>
          </div>
          <button className={active.joined ? styles.secondary : styles.primary} disabled={busy} onClick={() => {
            setForm(null);
            void act(() => store.membership(member, active, !active.joined), active.joined ? "You left the group." : "You joined the group.");
          }}>{active.joined ? "Leave group" : "Join group"}</button>
        </div>
        {!canRead ? <p className={styles.empty}>Join this group to read the discussion, post, and reply.</p> : <>
          {active.joined && <form className={styles.form} onSubmit={submitPost}>
            <label>Start a discussion
              <textarea rows={3} value={drafts[active.id] ?? ""} onChange={(event) => {
                const value = event.target.value;
                setDrafts((previous) => ({ ...previous, [active.id]: value }));
              }} maxLength={messageLimit} required placeholder="Share something with the group…" />
            </label>
            <div className={styles.actions}><button className={styles.primary} disabled={busy || !(drafts[active.id] ?? "").trim()}>Publish post</button>
              <span className={styles.meta}>Visible to group members and moderators</span></div>
          </form>}
          <h3 className={styles.discussionTitle}>Discussion</h3>
          {feedLoading && <p role="status">Loading discussion…</p>}
          {!feedLoading && !feedError && !roots.length && <p className={styles.empty}>No posts yet. Start the conversation.</p>}
          {!feedLoading && !feedError && roots.map((root) => <article key={root.id} className={styles.thread}>
            {renderMessage(root)}
            <div className={styles.replies}>{visibleMessages.filter((message) => message.parent_id === root.id).map((reply) =>
              <div className={styles.reply} key={reply.id}>{renderMessage(reply)}</div>)}</div>
          </article>)}
        </>}
      </section>}
    </div>}
  </>;

  function renderMessage(message: DiscussionMessage) {
    const mine = message.author_id === member.id;
    const editing = form?.message.id === message.id;
    return <>
      <div className={styles.byline}><strong>{message.author_name}</strong><time dateTime={message.created_at}>{formatDate.format(new Date(message.created_at))}</time></div>
      <p className={styles.messageBody}>{message.body}</p>
      <div className={styles.actions}>
        {!message.parent_id && active?.joined && <button className={styles.small} disabled={busy} onClick={() => openForm("reply", message)}>Reply</button>}
        {mine && active?.joined && <button className={styles.small} disabled={busy} onClick={() => openForm("edit", message)}>Edit</button>}
        {mine && <button className={styles.small} disabled={busy} onClick={() => {
          if (window.confirm("Remove your message from this group?")) void act(() => store.remove(member, message.id), "Message removed.");
        }}>Delete</button>}
        {!mine && active?.joined && <button className={styles.small} disabled={busy} onClick={() => openForm("report", message)}>Report</button>}
      </div>
      {editing && form && <form className={styles.form} onSubmit={submitResponse}>
        <label>{form.action === "report" ? "Why are you reporting this?" : form.action === "edit" ? "Edit message" : "Write a reply"}
          <textarea autoFocus maxLength={form.action === "report" ? 500 : messageLimit} rows={3} required value={response} onChange={(event) => setResponse(event.target.value)} />
        </label>
        <div className={styles.actions}>
          <button className={styles.primary} disabled={busy || !response.trim()}>{form.action === "report" ? "Send report" : form.action === "edit" ? "Save edit" : "Post reply"}</button>
          <button type="button" className={styles.secondary} disabled={busy} onClick={() => setForm(null)}>Cancel</button>
        </div>
      </form>}
    </>;
  }
}
