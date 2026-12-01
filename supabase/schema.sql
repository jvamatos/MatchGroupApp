-- =====================================================================
-- GroupMatch database setup
-- How to use: Supabase dashboard > SQL Editor > New query >
-- paste this whole file > click "Run". Run it once on a new project.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- tables ----------

create table public.app_settings (
  id int primary key default 1 check (id = 1),
  allowed_domains text[] not null default '{}'   -- e.g. '{campus.ul.pt}'. Empty = any email.
);
insert into public.app_settings (id) values (1);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  degree text not null default '',
  year text not null default '',
  bio text not null default '',
  goal int not null default 2 check (goal between 0 and 3),
  pace int not null default 1 check (pace between 0 and 2),
  meet int not null default 2 check (meet between 0 and 2),
  availability text[] not null default '{}',
  good text[] not null default '{}',
  avg_grade numeric,
  grade_scale int not null default 20,
  best jsonb not null default '[]',
  show_grades boolean not null default true,
  grades_verified boolean not null default false,
  photo_url text,
  avatar jsonb,
  is_admin boolean not null default false,
  banned boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.contacts (
  user_id uuid primary key references public.profiles on delete cascade,
  phone text not null
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 80),
  code text,
  default_size int not null default 4 check (default_size between 2 and 10),
  deadline date,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses on delete cascade,
  captain_id uuid references public.profiles on delete set null,
  name text,
  bio text not null default '',
  target_size int not null default 4 check (target_size between 2 and 10),
  offline_count int not null default 0 check (offline_count between 0 and 9),
  want text[] not null default '{}',
  whatsapp_link text,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id),
  unique (user_id, course_id)          -- one group per course
);

create table public.enrollments (
  user_id uuid not null references public.profiles on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  pref_size int not null default 4 check (pref_size between 2 and 10),
  created_at timestamptz not null default now(),
  primary key (user_id, course_id)
);

create table public.swipes (
  id bigint generated always as identity primary key,
  from_user uuid not null references public.profiles on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  target_kind text not null check (target_kind in ('user','group')),
  target_id uuid not null,
  as_group uuid references public.groups on delete set null,   -- set when swiping on behalf of my group
  dir smallint not null check (dir in (-1, 1)),
  created_at timestamptz not null default now(),
  unique (from_user, course_id, target_kind, target_id)
);

create table public.endorsements (
  from_user uuid not null references public.profiles on delete cascade,
  to_user uuid not null references public.profiles on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_user, to_user, course_id)
);

create table public.reports (
  id bigint generated always as identity primary key,
  reporter uuid references public.profiles on delete set null,
  reported uuid not null references public.profiles on delete cascade,
  reason text not null default '',
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.blocks (
  blocker uuid not null references public.profiles on delete cascade,
  blocked uuid not null references public.profiles on delete cascade,
  primary key (blocker, blocked)
);

create table public.verifications (
  user_id uuid primary key references public.profiles on delete cascade,
  path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create index on public.swipes (target_id);
create index on public.swipes (course_id);
create index on public.group_members (course_id);
create index on public.enrollments (course_id);

-- ---------- helper functions ----------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false)
$$;

create or replace function public.my_group_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select group_id from group_members where user_id = auth.uid()
$$;

create or replace function public.shares_group(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members x join group_members y on x.group_id = y.group_id
                 where x.user_id = a and y.user_id = b)
$$;

create or replace function public.blocked_ids() returns table (id uuid)
language sql stable security definer set search_path = public as $$
  select blocked from blocks where blocker = auth.uid()
  union select blocker from blocks where blocked = auth.uid()
$$;

-- new sign-up: check the email domain, create an empty profile
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare d text[];
begin
  select allowed_domains into d from app_settings where id = 1;
  if coalesce(array_length(d, 1), 0) > 0 and not (lower(split_part(new.email, '@', 2)) = any (d)) then
    raise exception 'Please sign up with your university email';
  end if;
  insert into profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- users cannot make themselves admin, unban themselves or self-verify grades.
-- Editing grades removes the verified badge.
create or replace function public.protect_profile() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.is_admin := old.is_admin;
    new.banned := old.banned;
    if new.avg_grade is distinct from old.avg_grade or new.best is distinct from old.best
       or new.grade_scale is distinct from old.grade_scale then
      new.grades_verified := false;
    else
      new.grades_verified := old.grades_verified;
    end if;
  end if;
  return new;
end $$;
create trigger protect_profile before update on public.profiles
  for each row execute function public.protect_profile();

-- ---------- group actions ----------

create or replace function public._join_group(p_user uuid, p_group uuid, p_course uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t int; off int; n int;
begin
  select target_size, offline_count into t, off from groups where id = p_group for update;
  if not found then return jsonb_build_object('matched', false, 'reason', 'gone'); end if;
  if exists (select 1 from group_members where user_id = p_user and course_id = p_course) then
    return jsonb_build_object('matched', false, 'reason', 'already');
  end if;
  select count(*) into n from group_members where group_id = p_group;
  if n + off >= t then return jsonb_build_object('matched', false, 'reason', 'full'); end if;
  insert into group_members (group_id, user_id, course_id) values (p_group, p_user, p_course);
  insert into enrollments (user_id, course_id) values (p_user, p_course) on conflict do nothing;
  return jsonb_build_object('matched', true, 'group_id', p_group);
end $$;
revoke execute on function public._join_group(uuid, uuid, uuid) from public, anon, authenticated;

-- swipe right (1) or left (-1) on a person or a group. Returns {matched, group_id}.
create or replace function public.swipe(p_course uuid, p_kind text, p_target uuid, p_dir int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); mg uuid; tg uuid; g uuid; sz int;
begin
  if me is null then raise exception 'Not signed in'; end if;
  if p_kind not in ('user','group') or p_dir not in (-1, 1) then raise exception 'Bad swipe'; end if;
  if (select banned from profiles where id = me) then raise exception 'Account suspended'; end if;
  select group_id into mg from group_members where user_id = me and course_id = p_course;

  insert into swipes (from_user, course_id, target_kind, target_id, as_group, dir)
  values (me, p_course, p_kind, p_target, mg, p_dir)
  on conflict (from_user, course_id, target_kind, target_id)
  do update set dir = excluded.dir, as_group = excluded.as_group, created_at = now();

  if p_dir < 0 then return jsonb_build_object('matched', false); end if;

  if p_kind = 'group' then                          -- I (solo) want to join a group
    if mg is not null then return jsonb_build_object('matched', false, 'reason', 'already'); end if;
    if exists (select 1 from swipes where course_id = p_course and target_kind = 'user'
               and target_id = me and as_group = p_target and dir = 1) then
      return _join_group(me, p_target, p_course);
    end if;
    return jsonb_build_object('matched', false);
  end if;

  if exists (select 1 from blocked_ids() b where b.id = p_target) then
    return jsonb_build_object('matched', false);
  end if;
  select group_id into tg from group_members where user_id = p_target and course_id = p_course;
  if tg is not null then return jsonb_build_object('matched', false, 'reason', 'taken'); end if;

  if mg is not null then                            -- my group invites a solo person
    if exists (select 1 from swipes where from_user = p_target and course_id = p_course
               and target_kind = 'group' and target_id = mg and dir = 1) then
      return _join_group(p_target, mg, p_course);
    end if;
    return jsonb_build_object('matched', false);
  end if;

  -- two solo people: if they liked me too, start a new group
  if exists (select 1 from swipes where from_user = p_target and course_id = p_course
             and target_kind = 'user' and target_id = me and as_group is null and dir = 1) then
    select coalesce(e.pref_size, c.default_size, 4) into sz
      from courses c left join enrollments e on e.course_id = c.id and e.user_id = p_target
     where c.id = p_course;
    insert into groups (course_id, captain_id, target_size)
      values (p_course, p_target, greatest(2, coalesce(sz, 4))) returning id into g;
    insert into group_members (group_id, user_id, course_id) values (g, p_target, p_course), (g, me, p_course);
    insert into enrollments (user_id, course_id) values (p_target, p_course), (me, p_course) on conflict do nothing;
    return jsonb_build_object('matched', true, 'group_id', g, 'new_group', true);
  end if;
  return jsonb_build_object('matched', false);
end $$;

create or replace function public.start_group(p_course uuid, p_size int, p_offline int, p_want text[], p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if exists (select 1 from group_members where user_id = auth.uid() and course_id = p_course) then
    raise exception 'You are already in a group for this course';
  end if;
  if p_size < 2 or p_size > 10 or p_offline < 0 or p_offline + 1 > p_size then
    raise exception 'Check the group size';
  end if;
  insert into enrollments (user_id, course_id) values (auth.uid(), p_course) on conflict do nothing;
  insert into groups (course_id, captain_id, target_size, offline_count, want, name)
    values (p_course, auth.uid(), p_size, p_offline, coalesce(p_want, '{}'), nullif(trim(p_name), ''))
    returning id into g;
  insert into group_members (group_id, user_id, course_id) values (g, auth.uid(), p_course);
  return g;
end $$;

create or replace function public.leave_group(p_course uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  delete from group_members where user_id = auth.uid() and course_id = p_course returning group_id into g;
  if g is null then return; end if;
  if not exists (select 1 from group_members where group_id = g) then
    delete from groups where id = g;
  else
    update groups set captain_id = (select user_id from group_members where group_id = g order by joined_at limit 1)
     where id = g and captain_id = auth.uid();
  end if;
end $$;

create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- admin actions ----------

create or replace function public.admin_set_course(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  update courses set status = p_status where id = p_id;
end $$;

-- approve or reject a grade check. Returns the file path so the app can delete the screenshot.
create or replace function public.admin_verify(p_user uuid, p_ok boolean) returns text
language plpgsql security definer set search_path = public as $$
declare p text;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  select path into p from verifications where user_id = p_user;
  update verifications set status = case when p_ok then 'approved' else 'rejected' end, path = null
   where user_id = p_user;
  update profiles set grades_verified = p_ok where id = p_user;
  return p;
end $$;

create or replace function public.admin_ban(p_user uuid, p_ban boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  update profiles set banned = p_ban where id = p_user;
end $$;

create or replace function public.admin_resolve_report(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  update reports set resolved = true where id = p_id;
end $$;

-- ---------- who can see and change what (row level security) ----------

alter table public.app_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.courses enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.enrollments enable row level security;
alter table public.swipes enable row level security;
alter table public.endorsements enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;
alter table public.verifications enable row level security;

create policy "settings readable" on public.app_settings for select to authenticated using (true);

create policy "profiles readable" on public.profiles for select to authenticated
  using (not banned or id = auth.uid() or is_admin());
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- phone numbers: only you and people in a group with you
create policy "phone visible to group mates" on public.contacts for select to authenticated
  using (user_id = auth.uid() or shares_group(auth.uid(), user_id));
create policy "add own phone" on public.contacts for insert to authenticated with check (user_id = auth.uid());
create policy "edit own phone" on public.contacts for update to authenticated using (user_id = auth.uid());

create policy "courses readable" on public.courses for select to authenticated
  using (status = 'approved' or created_by = auth.uid() or is_admin());
create policy "suggest course" on public.courses for insert to authenticated
  with check (created_by = auth.uid() and (status = 'pending' or is_admin()));
create policy "admin edits courses" on public.courses for update to authenticated using (is_admin());
create policy "admin deletes courses" on public.courses for delete to authenticated using (is_admin());

create policy "groups readable" on public.groups for select to authenticated using (true);
create policy "members edit group" on public.groups for update to authenticated
  using (id in (select my_group_ids())) with check (id in (select my_group_ids()));

create policy "members readable" on public.group_members for select to authenticated using (true);

create policy "enrollments readable" on public.enrollments for select to authenticated using (true);
create policy "join course" on public.enrollments for insert to authenticated with check (user_id = auth.uid());
create policy "edit own enrollment" on public.enrollments for update to authenticated using (user_id = auth.uid());
create policy "leave course" on public.enrollments for delete to authenticated using (user_id = auth.uid());

create policy "see relevant swipes" on public.swipes for select to authenticated using (
  from_user = auth.uid()
  or (target_kind = 'user' and target_id = auth.uid())
  or (target_kind = 'group' and target_id in (select my_group_ids()))
  or as_group in (select my_group_ids()));
create policy "undo own skip" on public.swipes for delete to authenticated using (from_user = auth.uid() and dir = -1);

create policy "endorsements readable" on public.endorsements for select to authenticated using (true);
create policy "endorse group mates" on public.endorsements for insert to authenticated
  with check (from_user = auth.uid() and to_user <> auth.uid() and shares_group(auth.uid(), to_user));
create policy "remove own endorsement" on public.endorsements for delete to authenticated using (from_user = auth.uid());

create policy "send report" on public.reports for insert to authenticated with check (reporter = auth.uid());
create policy "admin reads reports" on public.reports for select to authenticated using (is_admin());

create policy "own blocks" on public.blocks for select to authenticated using (blocker = auth.uid());
create policy "block someone" on public.blocks for insert to authenticated with check (blocker = auth.uid());
create policy "unblock" on public.blocks for delete to authenticated using (blocker = auth.uid());

create policy "own or admin verification" on public.verifications for select to authenticated
  using (user_id = auth.uid() or is_admin());
create policy "request verification" on public.verifications for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');
create policy "resubmit verification" on public.verifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and status = 'pending');

-- ---------- file storage ----------

insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('transcripts', 'transcripts', false) on conflict do nothing;

create policy "upload own photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own photo" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "upload own transcript" on storage.objects for insert to authenticated
  with check (bucket_id = 'transcripts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own or admin reads transcript" on storage.objects for select to authenticated
  using (bucket_id = 'transcripts' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "own or admin deletes transcript" on storage.objects for delete to authenticated
  using (bucket_id = 'transcripts' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
