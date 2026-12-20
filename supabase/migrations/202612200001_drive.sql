create table public.drive_roles (id uuid primary key references auth.users on delete cascade, role text not null check(role in('owner','editor')));
create table public.drive_bootstrap (singleton bool primary key check(singleton), claimed_at timestamptz default now());
create table public.drive_versions (id bigint generated always as identity primary key, created_at timestamptz default now(), actor uuid, published bool not null, config jsonb not null);
create index drive_live on public.drive_versions(published,id desc);
create table public.drive_content(version_id bigint references public.drive_versions on delete cascade, id text, kind text not null, data jsonb not null,primary key(version_id,id));
create table public.drive_audit(id bigint generated always as identity primary key, created_at timestamptz default now(),actor uuid,action text not null);
create table public.drive_events(id bigint generated always as identity primary key, created_at timestamptz default now(), visitor text, data jsonb not null);
create index drive_recent on public.drive_events(created_at desc);
create table public.drive_limits(key text primary key, hits int not null, expires timestamptz not null);
do $$ declare rel text;begin foreach rel in array array['drive_roles','drive_bootstrap','drive_versions','drive_content','drive_audit','drive_events','drive_limits'] loop
 execute format('alter table public.%I enable row level security',rel);
 execute format('revoke all on public.%I from public, anon, authenticated',rel);
 execute format('grant all on public.%I to service_role',rel);
end loop;end $$;
-- Closed by default. Server routes check Auth, MFA and role before reading any draft.
create function public.drive_grant(p_actor uuid,p_target uuid,p_role text) returns void language plpgsql set search_path='' as $$
begin
 if p_role='owner' then
  insert into public.drive_bootstrap(singleton) values(true);
 elsif not exists(select 1 from public.drive_roles where id=p_actor and role='owner') or p_actor=p_target then raise exception 'Denied'; end if;
 if p_role='remove' then delete from public.drive_roles where id=p_target and role='editor';
 else insert into public.drive_roles values(p_target,p_role);end if;
 insert into public.drive_audit(actor,action) values(p_actor,p_role||' '||p_target::text);
end $$;
create function public.drive_save(p_actor uuid,p_live bool,p_config jsonb,p_items jsonb) returns bigint language plpgsql set search_path='' as $$
declare v bigint; begin
 if not exists(select 1 from public.drive_roles where id=p_actor and (not p_live or role='owner')) then raise exception 'Denied'; end if;
 insert into public.drive_versions(actor,published,config) values(p_actor,p_live,p_config) returning id into v;
 insert into public.drive_content select v,x->>'id',x->>'kind',x from jsonb_array_elements(p_items) x;
 insert into public.drive_audit(actor,action) values(p_actor,(case when p_live then 'Published ' else 'Draft ' end)||v::text);
 return v; end $$;
create function public.drive_allow(p_key text,p_max int) returns boolean language plpgsql set search_path='' as $$
declare h int;begin
 delete from public.drive_limits where expires<now();
 insert into public.drive_limits values(p_key,1,now()+interval '60 seconds') on conflict(key) do update set hits=public.drive_limits.hits+1 returning hits into h;
 return h<=p_max;end $$;
revoke all on function public.drive_save(uuid,bool,jsonb,jsonb),public.drive_allow(text,int),public.drive_grant(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.drive_save(uuid,bool,jsonb,jsonb),public.drive_allow(text,int),public.drive_grant(uuid,uuid,text) to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('drive-media','drive-media',true,4000000,array['image/jpeg','image/png','image/webp','model/gltf-binary','audio/mpeg']) on conflict(id) do nothing;
