-- Run after 20261123160000_community_groups.sql.
-- Community uses the same protected account roles as the rest of the site.
create or replace function public.is_admin()
returns boolean language sql stable set search_path = ''
as $$
  select exists (
    select 1 from public.users u where u.id = (select auth.uid()) and u.role = 'admin'
  );
$$;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;

drop policy "hosts readable" on public.group_hosts;
drop policy "own memberships join" on public.group_memberships;
create policy "Members join active groups" on public.group_memberships
  for insert to authenticated with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.community_groups g where g.id = group_memberships.group_id and g.is_active
    )
  );

create or replace function public.group_member_counts()
returns table (group_id uuid, member_count bigint)
language sql stable security definer set search_path = ''
as $$
  select m.group_id, count(*) from public.group_memberships m
  join public.community_groups g on g.id = m.group_id
  where (select auth.uid()) is not null and (g.is_active or (select public.is_admin()))
  group by m.group_id;
$$;
revoke all on function public.group_member_counts() from public, anon, authenticated;
grant execute on function public.group_member_counts() to authenticated;

create function public.community_group_host_names()
returns table (group_id uuid, display_name text)
language sql stable security definer set search_path = ''
as $$
  select h.group_id, p.display_name from public.group_hosts h
  join public.community_groups g on g.id = h.group_id
  join public.member_profiles p on p.user_id = h.user_id
  where (select auth.uid()) is not null and (g.is_active or (select public.is_admin()))
  order by h.group_id, p.display_name;
$$;
revoke all on function public.community_group_host_names() from public, anon, authenticated;
grant execute on function public.community_group_host_names() to authenticated;

create function public.create_community_launch_group(group_name text, group_description text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  new_group_id uuid;
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  if not exists (select 1 from public.member_profiles p where p.user_id = viewer) then
    raise exception 'A member profile is required';
  end if;
  if group_name is null or char_length(btrim(group_name)) not between 1 and 100
    or group_description is null or char_length(btrim(group_description)) not between 1 and 500 then
    raise exception 'A group name and description are required';
  end if;

  insert into public.community_groups (name, description, created_by)
  values (btrim(group_name), btrim(group_description), viewer) returning id into new_group_id;
  insert into public.group_hosts (group_id, user_id) values (new_group_id, viewer);
  insert into public.group_memberships (group_id, user_id) values (new_group_id, viewer);
  return new_group_id;
end;
$$;
revoke all on function public.create_community_launch_group(text, text) from public, anon, authenticated;
grant execute on function public.create_community_launch_group(text, text) to authenticated;

create table public.community_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.community_groups(id) on delete cascade,
  parent_id uuid,
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text not null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  unique (group_id, id),
  foreign key (group_id, parent_id) references public.community_messages(group_id, id) on delete cascade
);
create index community_messages_feed on public.community_messages (group_id, parent_id, created_at desc) where removed_at is null;

create table public.community_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.community_messages(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (message_id, reporter_id)
);
create index community_reports_open on public.community_reports (created_at) where closed_at is null;

alter table public.community_messages enable row level security;
alter table public.community_reports enable row level security;
revoke all on public.community_messages, public.community_reports from public, anon, authenticated;
grant select on public.community_messages to authenticated;
grant insert (id, group_id, parent_id, body), update (body) on public.community_messages to authenticated;
grant insert (message_id, reason) on public.community_reports to authenticated;

create function public.stamp_community_author()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  select p.display_name into new.author_name
    from public.member_profiles p where p.user_id = (select auth.uid());
  new.author_name := coalesce(new.author_name, 'Member');
  return new;
end;
$$;
revoke all on function public.stamp_community_author() from public, anon, authenticated;
create trigger stamp_community_author before insert on public.community_messages
for each row execute function public.stamp_community_author();

create function public.is_active_community_member(target_group uuid)
returns boolean language sql stable set search_path = ''
as $$
  select exists (
    select 1 from public.group_memberships m
    join public.community_groups g on g.id = m.group_id
    where m.group_id = target_group and g.is_active and m.user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_active_community_member(uuid) from public, anon, authenticated;
grant execute on function public.is_active_community_member(uuid) to authenticated;

-- Read the root without re-entering the messages policy. It returns only whether
-- the caller can participate or moderate in a live thread.
create function public.community_root_visible(target_group uuid, root_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select ((select public.is_admin()) or public.is_active_community_member(target_group))
    and exists (
      select 1 from public.community_messages m join public.community_groups g on g.id = m.group_id
      where m.id = root_id and m.group_id = target_group and m.parent_id is null
        and m.removed_at is null and g.is_active
    );
$$;
revoke all on function public.community_root_visible(uuid, uuid) from public, anon, authenticated;
grant execute on function public.community_root_visible(uuid, uuid) to authenticated;

create policy "Members and moderators see active discussions" on public.community_messages
  for select to authenticated using (
    removed_at is null and
    (public.is_active_community_member(group_id) or
      ((select public.is_admin()) and exists (select 1 from public.community_groups g where g.id = group_id and g.is_active))) and
    (parent_id is null or public.community_root_visible(group_id, parent_id))
  );

create policy "Joined members publish messages" on public.community_messages
  for insert to authenticated with check (
    author_id = (select auth.uid()) and public.is_active_community_member(group_id)
    and (parent_id is null or public.community_root_visible(group_id, parent_id))
  );

create policy "Authors edit their own messages" on public.community_messages
  for update to authenticated
  using (author_id = (select auth.uid()) and removed_at is null and public.is_active_community_member(group_id))
  with check (author_id = (select auth.uid()) and removed_at is null and public.is_active_community_member(group_id));

create policy "Joined members can report visible messages by another author" on public.community_reports
  for insert to authenticated with check (
    reporter_id = (select auth.uid()) and exists (
      select 1 from public.community_messages m where m.id = community_reports.message_id
        and m.author_id <> (select auth.uid()) and public.is_active_community_member(m.group_id)
    )
  );

create function public.open_community_reports()
returns table (id uuid, message_id uuid, reason text, body text, author_name text)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.message_id, r.reason, m.body, m.author_name
  from public.community_reports r join public.community_messages m on m.id = r.message_id
  where (select public.is_admin()) and r.closed_at is null
    and m.removed_at is null and (m.parent_id is null or public.community_root_visible(m.group_id, m.parent_id))
  order by r.created_at, r.id limit 100;
$$;
revoke all on function public.open_community_reports() from public, anon, authenticated;
grant execute on function public.open_community_reports() to authenticated;

create function public.dismiss_community_report(report_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  update public.community_reports r set closed_at = now()
    where r.id = dismiss_community_report.report_id and r.closed_at is null;
end;
$$;
revoke all on function public.dismiss_community_report(uuid) from public, anon, authenticated;
grant execute on function public.dismiss_community_report(uuid) to authenticated;

create function public.remove_community_message(message_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  target public.community_messages%rowtype;
  viewer uuid := auth.uid();
begin
  select * into target from public.community_messages m
    where m.id = remove_community_message.message_id for update;
  if not found or viewer is null or (target.author_id <> viewer and not public.is_admin()) then
    raise insufficient_privilege;
  end if;
  if target.removed_at is not null then return; end if;

  update public.community_messages m set removed_at = now() where m.id = target.id;
  update public.community_reports r set closed_at = now()
    where r.closed_at is null and exists (
      select 1 from public.community_messages m
      where m.id = r.message_id and (m.id = target.id or m.parent_id = target.id)
    );
end;
$$;
revoke all on function public.remove_community_message(uuid) from public, anon, authenticated;
grant execute on function public.remove_community_message(uuid) to authenticated;
