create table public.wa_clients (
 id uuid primary key default gen_random_uuid(), name text not null,
 email text unique, password_hash text, phone_number_id text unique, waba_id text,
 access_token_ciphertext text, display_phone_number text,
 status text not null default 'active' check(status in ('active','suspended')),
 created_at timestamptz default now()
);
insert into public.wa_clients(id,name) values ('00000000-0000-4000-8000-000000000001','Avnor Media');
create table public.wa_contacts(like public.contacts including defaults);
create table public.wa_messages(like public.messages including defaults);
create table public.wa_campaigns(like public.campaigns including defaults);
do $$ declare t text; begin
 foreach t in array array['contacts','messages','campaigns'] loop
 execute format('alter table public.wa_%I add primary key(id), add column workspace_id uuid not null references public.wa_clients(id)',t);
 execute format('insert into public.wa_%I select *, %L::uuid from public.%I',t,'00000000-0000-4000-8000-000000000001',t);
 execute format('create index on public.wa_%I(workspace_id,created_at desc)',t);
 end loop;
end $$;
alter table public.wa_contacts add unique(workspace_id,wa_id), alter column opted_in set default false,
 add business_name text,add niche text,add founder text,add email text,add address text,add website text,
 add rating text,add reviews text,add website_status text,add digital_score text,add lead_priority text,
 add consent_at timestamptz,add consent_source text,add consent_proof text,add consent_scope text,
 add blocked_at timestamptz,add verified_inbound timestamptz;
update public.wa_contacts set blocked_at=case when opted_in=false then now() end,opted_in=false;
alter table public.wa_messages add unique(workspace_id,wamid);
create index on public.wa_messages(workspace_id,wa_id,created_at desc);
create table public.wa_consent_events(id bigint generated always as identity primary key,workspace_id uuid references public.wa_clients(id),wa_id text,recorded_at timestamptz default now(),details jsonb);
create function public.wa_consent_log() returns trigger language plpgsql set search_path='' as $$
begin
 insert into public.wa_consent_events(workspace_id,wa_id,details) values(new.workspace_id,new.wa_id,jsonb_build_object('blocked',new.blocked_at,'source',new.consent_source,'proof',new.consent_proof,'scope',new.consent_scope,'consent_at',new.consent_at));
 return new;
end $$;
create trigger wa_log after insert or update of blocked_at,consent_at on public.wa_contacts for each row execute function public.wa_consent_log();
create function public.wa_receive(w uuid,n text,ts timestamptz,mid text,k text,msg text,stop boolean,person text)
returns void language plpgsql set search_path='' as $$
begin
 insert into public.wa_messages(workspace_id,wa_id,created_at,wamid,kind,body,direction,status) values(w,n,ts,mid,k,msg,'in','received') on conflict(workspace_id,wamid) do nothing;
 if not found then return; end if;
 insert into public.wa_contacts as c(workspace_id,wa_id,name,last_inbound,verified_inbound,blocked_at)
 values(w,n,person,ts,ts,case when stop then ts end)
 on conflict(workspace_id,wa_id) do update set last_inbound=greatest(c.last_inbound,ts),verified_inbound=greatest(c.verified_inbound,ts),
 blocked_at=case when stop then greatest(c.blocked_at,ts) else c.blocked_at end,
 opted_in=case when stop then false else c.opted_in end;
end $$;
revoke all on function public.wa_receive(uuid,text,timestamptz,text,text,text,boolean,text) from public,anon,authenticated;
grant execute on function public.wa_receive(uuid,text,timestamptz,text,text,text,boolean,text) to service_role;
do $$ declare t text; begin
 foreach t in array array['wa_clients','wa_contacts','wa_messages','wa_campaigns','wa_consent_events'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select,insert,update on public.%I to service_role',t);
 end loop;
end $$;
