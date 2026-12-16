create table if not exists public.groups (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  code text not null unique check (code ~ '^[A-F0-9]{12}$'),
  created_at timestamptz not null default now()
);

alter table public.groups
  add column if not exists owner_id uuid references auth.users(id) on delete set null;

alter table public.groups
  add column if not exists category text not null default 'church'
  check (category in ('church', 'university'));

create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.group_meetings (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  starts_at timestamptz not null,
  location text check (location is null or char_length(location) <= 120),
  details text check (details is null or char_length(details) <= 500),
  created_at timestamptz not null default now()
);

create table if not exists public.group_messages (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.ai_video_jobs (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_task_id text unique,
  consent_confirmed boolean not null default false check (consent_confirmed),
  status text not null default 'submitting'
    check (status in ('submitting', 'queued', 'running', 'succeeded', 'failed')),
  output_url text,
  created_at timestamptz not null default now()
);

create index if not exists group_messages_group_created_at_idx
  on public.group_messages (group_id, created_at desc, id desc);
create index if not exists ai_video_jobs_user_created_at_idx
  on public.ai_video_jobs (user_id, created_at desc);

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_meetings enable row level security;
alter table public.group_messages enable row level security;
alter table public.ai_video_jobs enable row level security;
revoke all on table public.groups from public, anon, authenticated;
revoke all on table public.group_members from public, anon, authenticated;
revoke all on table public.group_meetings from public, anon, authenticated;
revoke all on table public.group_messages from public, anon, authenticated;
revoke all on table public.ai_video_jobs from public, anon, authenticated;
grant select, insert, update on table public.ai_video_jobs to service_role;

create or replace function public.reserve_ai_video_generation(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  reserved_job_id uuid;
begin
  perform 1
  from auth.users
  where id = p_user_id
  for update;

  if not found then
    return null;
  end if;

  if (
    select pg_catalog.count(*)
    from public.ai_video_jobs
    where user_id = p_user_id
      and created_at >= pg_catalog.now() - interval '24 hours'
      and (provider_task_id is not null or status = 'submitting')
  ) >= 3 then
    return null;
  end if;

  insert into public.ai_video_jobs (user_id, consent_confirmed)
  values (p_user_id, true)
  returning id into reserved_job_id;

  return reserved_job_id;
end;
$$;

revoke all on function public.reserve_ai_video_generation(uuid)
  from public, anon, authenticated;
grant execute on function public.reserve_ai_video_generation(uuid)
  to service_role;

create or replace function public.is_group_realtime_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.group_members as membership
      join public.groups as group_row
        on group_row.id = membership.group_id
      where membership.user_id = auth.uid()
        and realtime.topic() = 'group-presence:' || group_row.code
    );
$$;

revoke all on function public.is_group_realtime_member()
  from public, anon, authenticated;
grant execute on function public.is_group_realtime_member() to authenticated;

drop policy if exists "Group members can receive private group realtime"
  on realtime.messages;
create policy "Group members can receive private group realtime"
  on realtime.messages
  for select
  to authenticated
  using (
    extension in ('presence', 'broadcast')
    and public.is_group_realtime_member()
  );

drop policy if exists "Group members can publish private group realtime"
  on realtime.messages;
create policy "Group members can publish private group realtime"
  on realtime.messages
  for insert
  to authenticated
  with check (
    extension in ('presence', 'broadcast')
    and public.is_group_realtime_member()
  );

drop function if exists public.create_group(text);
drop function if exists public.create_group(text, text);
drop function if exists public.join_group(text);
drop function if exists public.my_groups();
drop function if exists public.leave_group(text);
drop function if exists public.delete_group(text);
drop function if exists public.create_group_meeting(text, text, timestamptz, text, text);
drop function if exists public.list_group_meetings(text);
drop function if exists public.cancel_group_meeting(uuid);
drop function if exists public.update_group_meeting(uuid, text, timestamptz, text, text);
drop function if exists public.list_group_messages(text);
drop function if exists public.send_group_message(text, text);

create function public.create_group(name text, category text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_name text;
  normalized_category text;
  generated_code text;
  created_group_id uuid;
  created_name text;
  current_user_id uuid;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Sign in before creating a group.';
  end if;

  normalized_name := btrim(name);
  normalized_category := lower(btrim(category));
  if normalized_name is null or char_length(normalized_name) not between 1 and 80 then
    raise exception 'Group name must be between 1 and 80 characters.';
  end if;
  if normalized_category not in ('church', 'university') then
    raise exception 'Choose Church or University as the group category.';
  end if;

  loop
    generated_code := pg_catalog.upper(
      pg_catalog.substr(
        pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', ''),
        1,
        12
      )
    );

    begin
      insert into public.groups as inserted_group (name, code, owner_id, category)
      values (
        normalized_name,
        generated_code,
        current_user_id,
        normalized_category
      )
      returning inserted_group.id, inserted_group.name
      into created_group_id, created_name;
      exit;
    exception
      when unique_violation then
        null;
    end;
  end loop;

  insert into public.group_members (group_id, user_id, role)
  values (created_group_id, current_user_id, 'owner');

  return pg_catalog.jsonb_build_object(
    'name', created_name,
    'code', generated_code,
    'category', normalized_category,
    'role', 'owner'
  );
end;
$$;

create function public.join_group(code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  matched_group public.groups;
  normalized_code text;
  current_user_id uuid;
  membership_role text;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Sign in before joining a group.';
  end if;

  normalized_code := pg_catalog.upper(btrim(code));

  select group_row.*
  into matched_group
  from public.groups as group_row
  where group_row.code = normalized_code;

  if not found then
    raise exception 'No group found with that code.';
  end if;

  if matched_group.owner_id = current_user_id then
    membership_role := 'owner';
  else
    membership_role := 'member';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (matched_group.id, current_user_id, membership_role)
  on conflict (group_id, user_id) do nothing;

  select membership.role
  into membership_role
  from public.group_members as membership
  where membership.group_id = matched_group.id
    and membership.user_id = current_user_id;

  return pg_catalog.jsonb_build_object(
    'name', matched_group.name,
    'code', matched_group.code,
    'category', matched_group.category,
    'role', membership_role
  );
end;
$$;

create function public.my_groups()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  group_list jsonb;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Sign in to view your groups.';
  end if;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'name', group_row.name,
        'code', group_row.code,
        'category', group_row.category,
        'role', membership.role
      )
      order by group_row.created_at desc
    ),
    '[]'::jsonb
  )
  into group_list
  from public.group_members as membership
  join public.groups as group_row on group_row.id = membership.group_id
  where membership.user_id = current_user_id;

  return group_list;
end;
$$;

create function public.leave_group(code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  removed_count integer;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Sign in before leaving a group.';
  end if;

  delete from public.group_members as membership
  using public.groups as group_row
  where membership.group_id = group_row.id
    and membership.user_id = current_user_id
    and membership.role = 'member'
    and group_row.code = pg_catalog.upper(btrim($1));

  get diagnostics removed_count = row_count;
  if removed_count = 0 then
    raise exception 'You cannot leave this group. Owners must delete the group.';
  end if;

  return pg_catalog.jsonb_build_object('left', true);
end;
$$;

create function public.delete_group(code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  deleted_count integer;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Sign in before deleting a group.';
  end if;

  delete from public.groups as group_row
  where group_row.code = pg_catalog.upper(btrim($1))
    and group_row.owner_id = current_user_id;

  get diagnostics deleted_count = row_count;
  if deleted_count = 0 then
    raise exception 'Group not found or you are not its owner.';
  end if;

  return pg_catalog.jsonb_build_object('deleted', true);
end;
$$;

create function public.create_group_meeting(
  group_code text,
  meeting_title text,
  meeting_starts_at timestamptz,
  meeting_location text,
  meeting_details text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  target_group_id uuid;
  created_meeting public.group_meetings;
  normalized_title text;
  normalized_location text;
  normalized_details text;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Sign in before scheduling a meeting.';
  end if;

  normalized_title := btrim(meeting_title);
  normalized_location := nullif(btrim(meeting_location), '');
  normalized_details := nullif(btrim(meeting_details), '');

  if normalized_title is null
     or char_length(normalized_title) not between 1 and 80 then
    raise exception 'Meeting title must be between 1 and 80 characters.';
  end if;
  if meeting_starts_at is null or meeting_starts_at <= now() then
    raise exception 'Choose a future date and time for the meeting.';
  end if;
  if normalized_location is not null and char_length(normalized_location) > 120 then
    raise exception 'Meeting location must be 120 characters or fewer.';
  end if;
  if normalized_details is not null and char_length(normalized_details) > 500 then
    raise exception 'Meeting notes must be 500 characters or fewer.';
  end if;

  select group_row.id
  into target_group_id
  from public.groups as group_row
  join public.group_members as membership
    on membership.group_id = group_row.id
  where group_row.code = pg_catalog.upper(btrim(group_code))
    and membership.user_id = current_user_id;

  if target_group_id is null then
    raise exception 'Join this group before scheduling a meeting.';
  end if;

  insert into public.group_meetings (
    group_id,
    created_by,
    title,
    starts_at,
    location,
    details
  )
  values (
    target_group_id,
    current_user_id,
    normalized_title,
    meeting_starts_at,
    normalized_location,
    normalized_details
  )
  returning * into created_meeting;

  return pg_catalog.jsonb_build_object(
    'id', created_meeting.id,
    'title', created_meeting.title,
    'starts_at', created_meeting.starts_at,
    'location', created_meeting.location,
    'details', created_meeting.details,
    'can_cancel', true
  );
end;
$$;

create function public.list_group_meetings(group_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  target_group_id uuid;
  meeting_list jsonb;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Sign in to view group meetings.';
  end if;

  select group_row.id
  into target_group_id
  from public.groups as group_row
  join public.group_members as membership
    on membership.group_id = group_row.id
  where group_row.code = pg_catalog.upper(btrim(group_code))
    and membership.user_id = current_user_id;

  if target_group_id is null then
    raise exception 'Join this group to view its meetings.';
  end if;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', meeting.id,
        'title', meeting.title,
        'starts_at', meeting.starts_at,
        'location', meeting.location,
        'details', meeting.details,
        'can_cancel', meeting.created_by = current_user_id
      )
      order by meeting.starts_at asc
    ),
    '[]'::jsonb
  )
  into meeting_list
  from public.group_meetings as meeting
  where meeting.group_id = target_group_id
    and meeting.starts_at >= now();

  return meeting_list;
end;
$$;

create function public.cancel_group_meeting(meeting_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  cancelled_count integer;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Sign in before cancelling a meeting.';
  end if;

  delete from public.group_meetings as meeting
  where meeting.id = meeting_id
    and meeting.created_by = current_user_id
    and meeting.starts_at > now();

  get diagnostics cancelled_count = row_count;
  if cancelled_count = 0 then
    raise exception 'Meeting not found, already started, or you did not schedule it.';
  end if;

  return pg_catalog.jsonb_build_object('cancelled', true);
end;
$$;

create function public.update_group_meeting(
  target_meeting_id uuid,
  meeting_title text,
  meeting_starts_at timestamptz,
  meeting_location text,
  meeting_details text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  updated_meeting public.group_meetings;
  normalized_title text;
  normalized_location text;
  normalized_details text;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Sign in before editing a meeting.';
  end if;

  normalized_title := btrim(meeting_title);
  normalized_location := nullif(btrim(meeting_location), '');
  normalized_details := nullif(btrim(meeting_details), '');

  if normalized_title is null
     or char_length(normalized_title) not between 1 and 80 then
    raise exception 'Meeting title must be between 1 and 80 characters.';
  end if;
  if meeting_starts_at is null or meeting_starts_at <= now() then
    raise exception 'Choose a future date and time for the meeting.';
  end if;
  if normalized_location is not null and char_length(normalized_location) > 120 then
    raise exception 'Meeting location must be 120 characters or fewer.';
  end if;
  if normalized_details is not null and char_length(normalized_details) > 500 then
    raise exception 'Meeting notes must be 500 characters or fewer.';
  end if;

  update public.group_meetings as meeting
  set
    title = normalized_title,
    starts_at = meeting_starts_at,
    location = normalized_location,
    details = normalized_details
  where meeting.id = target_meeting_id
    and meeting.created_by = current_user_id
    and meeting.starts_at > now()
  returning * into updated_meeting;

  if not found then
    raise exception 'Meeting not found, already started, or you did not schedule it.';
  end if;

  return pg_catalog.jsonb_build_object(
    'id', updated_meeting.id,
    'title', updated_meeting.title,
    'starts_at', updated_meeting.starts_at,
    'location', updated_meeting.location,
    'details', updated_meeting.details,
    'can_cancel', true
  );
end;
$$;

create function public.list_group_messages(group_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  target_group_id uuid;
  message_list jsonb;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Sign in to view group messages.';
  end if;

  select group_row.id
  into target_group_id
  from public.groups as group_row
  join public.group_members as membership
    on membership.group_id = group_row.id
  where group_row.code = pg_catalog.upper(btrim(group_code))
    and membership.user_id = current_user_id;

  if target_group_id is null then
    raise exception 'Join this group to view its messages.';
  end if;

  select coalesce(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'id', recent_messages.id,
        'body', recent_messages.body,
        'created_at', recent_messages.created_at,
        'sender_name', recent_messages.sender_name,
        'is_mine', recent_messages.user_id = current_user_id
      )
      order by recent_messages.created_at asc, recent_messages.id asc
    ),
    '[]'::jsonb
  )
  into message_list
  from (
    select
      message.id,
      message.user_id,
      message.body,
      message.created_at,
      coalesce(
        nullif(
          pg_catalog.left(
            pg_catalog.btrim(user_row.raw_user_meta_data ->> 'full_name'),
            80
          ),
          ''
        ),
        'Group member'
      ) as sender_name
    from public.group_messages as message
    join auth.users as user_row
      on user_row.id = message.user_id
    where message.group_id = target_group_id
    order by message.created_at desc, message.id desc
    limit 100
  ) as recent_messages;

  return message_list;
end;
$$;

create function public.send_group_message(group_code text, message_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid;
  target_group_id uuid;
  normalized_body text;
  sender_name text;
  created_message public.group_messages;
begin
  current_user_id := auth.uid();
  if current_user_id is null then
    raise exception 'Sign in before sending a group message.';
  end if;

  normalized_body := btrim(message_body);
  if normalized_body is null
     or char_length(normalized_body) not between 1 and 1000 then
    raise exception 'Messages must be between 1 and 1000 characters.';
  end if;

  select group_row.id
  into target_group_id
  from public.groups as group_row
  join public.group_members as membership
    on membership.group_id = group_row.id
  where group_row.code = pg_catalog.upper(btrim(group_code))
    and membership.user_id = current_user_id;

  if target_group_id is null then
    raise exception 'Join this group before sending a message.';
  end if;

  insert into public.group_messages (group_id, user_id, body)
  values (target_group_id, current_user_id, normalized_body)
  returning * into created_message;

  select coalesce(
    nullif(
      pg_catalog.left(
        pg_catalog.btrim(user_row.raw_user_meta_data ->> 'full_name'),
        80
      ),
      ''
    ),
    'Group member'
  )
  into sender_name
  from auth.users as user_row
  where user_row.id = current_user_id;

  return pg_catalog.jsonb_build_object(
    'id', created_message.id,
    'body', created_message.body,
    'created_at', created_message.created_at,
    'sender_name', sender_name,
    'is_mine', true
  );
end;
$$;

revoke all on function public.create_group(text, text) from public, anon, authenticated;
revoke all on function public.join_group(text) from public, anon, authenticated;
revoke all on function public.my_groups() from public, anon, authenticated;
revoke all on function public.leave_group(text) from public, anon, authenticated;
revoke all on function public.delete_group(text) from public, anon, authenticated;
revoke all on function public.create_group_meeting(text, text, timestamptz, text, text) from public, anon, authenticated;
revoke all on function public.list_group_meetings(text) from public, anon, authenticated;
revoke all on function public.cancel_group_meeting(uuid) from public, anon, authenticated;
revoke all on function public.update_group_meeting(uuid, text, timestamptz, text, text) from public, anon, authenticated;
revoke all on function public.list_group_messages(text) from public, anon, authenticated;
revoke all on function public.send_group_message(text, text) from public, anon, authenticated;
grant execute on function public.create_group(text, text) to authenticated;
grant execute on function public.join_group(text) to authenticated;
grant execute on function public.my_groups() to authenticated;
grant execute on function public.leave_group(text) to authenticated;
grant execute on function public.delete_group(text) to authenticated;
grant execute on function public.create_group_meeting(text, text, timestamptz, text, text) to authenticated;
grant execute on function public.list_group_meetings(text) to authenticated;
grant execute on function public.cancel_group_meeting(uuid) to authenticated;
grant execute on function public.update_group_meeting(uuid, text, timestamptz, text, text) to authenticated;
grant execute on function public.list_group_messages(text) to authenticated;
grant execute on function public.send_group_message(text, text) to authenticated;

notify pgrst, 'reload schema';
