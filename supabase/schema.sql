create table if not exists public.groups (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  code text not null unique check (code ~ '^[A-F0-9]{12}$'),
  created_at timestamptz not null default now()
);

alter table public.groups enable row level security;
revoke all on table public.groups from public, anon, authenticated;

drop function if exists public.create_group(text);
drop function if exists public.join_group(text);

create function public.create_group(name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_name text;
  generated_code text;
  created_name text;
begin
  normalized_name := btrim(name);

  if normalized_name is null or char_length(normalized_name) not between 1 and 80 then
    raise exception 'Group name must be between 1 and 80 characters.';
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
      insert into public.groups as inserted_group (name, code)
      values (normalized_name, generated_code)
      returning inserted_group.name into created_name;
      exit;
    exception
      when unique_violation then
        null;
    end;
  end loop;

  return pg_catalog.jsonb_build_object(
    'name', created_name,
    'code', generated_code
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
begin
  normalized_code := pg_catalog.upper(btrim(code));

  select group_row.*
  into matched_group
  from public.groups as group_row
  where group_row.code = normalized_code;

  if not found then
    raise exception 'No group found with that code.';
  end if;

  return pg_catalog.jsonb_build_object(
    'name', matched_group.name,
    'code', matched_group.code
  );
end;
$$;

revoke all on function public.create_group(text) from public;
revoke all on function public.join_group(text) from public;
grant execute on function public.create_group(text) to anon;
grant execute on function public.join_group(text) to anon;

notify pgrst, 'reload schema';
