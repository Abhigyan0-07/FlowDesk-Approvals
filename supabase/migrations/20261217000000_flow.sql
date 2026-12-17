create type public.actor_role as enum ('CREATOR','REVIEWER');
create type public.stage as enum ('DRAFT','SUBMITTED','APPROVED','REJECTED','CANCELLED');
create table public.profiles(
 id uuid primary key references auth.users, full_name text not null,
 role public.actor_role not null default 'CREATOR',
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create function public.provision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,full_name) values (new.id,coalesce(left(new.raw_user_meta_data->>'full_name',80),'Team member'));
 return new;
end $$;
revoke all on function public.provision() from public,anon,authenticated;
create trigger new_profile after insert on auth.users for each row execute function public.provision();
insert into public.profiles(id,full_name) select id,'Team member' from auth.users;

create table public.requests(
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(title) between 1 and 150 and title ~ '[^[:space:]]'),
 description text not null check(length(description) between 1 and 5000 and description ~ '[^[:space:]]'),
 status public.stage not null default 'DRAFT',created_by uuid not null references public.profiles,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 submitted_at timestamptz, reviewed_at timestamptz,reviewed_by uuid references public.profiles,
 cancelled_at timestamptz,version int not null default 1
);
create table public.request_history(
 id uuid primary key default gen_random_uuid(), request_id uuid not null references public.requests,
 previous_status public.stage,new_status public.stage not null,changed_by uuid not null references public.profiles,
 comment text check(length(comment)<=1000),changed_at timestamptz not null default now()
);
create index on public.requests(created_by);
create index on public.requests(status,created_at desc);
create index on public.requests(created_at desc);
create index on public.requests(reviewed_by);
create index on public.request_history(request_id,changed_at);
alter table public.profiles enable row level security;
alter table public.requests enable row level security;
alter table public.request_history enable row level security;
revoke all on public.profiles,public.requests,public.request_history from public,anon,authenticated;
grant select on public.profiles,public.requests,public.request_history to authenticated;
grant all on public.profiles,public.requests,public.request_history to service_role;
create policy self on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy scoped on public.requests for select to authenticated using(
 (created_by=(select auth.uid()) and (select role from public.profiles where id=auth.uid())='CREATOR')
 or ((status='SUBMITTED' or reviewed_by=(select auth.uid())) and (select role from public.profiles where id=auth.uid())='REVIEWER')
);
create policy visible on public.request_history for select to authenticated using(
 exists(select from public.requests where id=request_id)
);

-- Only the trusted backend may bind actor to a verified session.
create function public.write_request(actor uuid, item uuid default null, expected int default null,
 target public.stage default null, heading text default null, body text default null, note text default null)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
 kind public.actor_role;
 r public.requests;
 prior public.stage;
begin
 select role into strict kind from public.profiles where id=actor for share;
 if item is null then
  if kind <> 'CREATOR' or target is not null then raise insufficient_privilege; end if;
  insert into public.requests(title,description,created_by) values(heading,body,actor) returning * into r;
 else
  select * into strict r from public.requests where id=item for update;
  prior:=r.status;
  if expected is distinct from r.version then raise serialization_failure; end if;
  if target is null or not (
   (kind='CREATOR' and actor=r.created_by and
    ((prior='DRAFT' and target='SUBMITTED') or (prior in ('DRAFT','SUBMITTED') and target='CANCELLED')))
   or (kind='REVIEWER' and prior='SUBMITTED' and target in ('APPROVED','REJECTED'))
  ) then raise insufficient_privilege; end if;
  update public.requests set status=target,version=version+1,updated_at=now(),
   submitted_at=case when target='SUBMITTED' then now() else submitted_at end,
   reviewed_at=case when kind='REVIEWER' then now() end,
   reviewed_by=case when kind='REVIEWER' then actor end,
   cancelled_at=case when target='CANCELLED' then now() end
   where id=item returning * into r;
 end if;
 insert into public.request_history(request_id,previous_status,new_status,changed_by,comment)
 values(r.id,prior,r.status,actor,note);
 return r.id;
end $$;
revoke all on function public.write_request from public,anon,authenticated;
grant execute on function public.write_request to service_role;
