-- Multi-tenant WhatsApp workspaces
-- Run once in Supabase SQL Editor. Existing data is assigned to a legacy workspace.

create extension if not exists pgcrypto;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique,
  status text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'client' check (role in ('owner','client')),
  created_at timestamptz not null default now(),
  unique(workspace_id,user_id)
);

create index if not exists workspace_members_user_idx on public.workspace_members(user_id);
create index if not exists workspace_members_workspace_idx on public.workspace_members(workspace_id);

-- Each client can have their own Meta Cloud API connection.
-- access_token_ciphertext must contain an AES-GCM encrypted token, never plaintext.
create table if not exists public.whatsapp_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  label text not null default 'WhatsApp',
  phone_number_id text not null unique,
  waba_id text not null,
  display_phone_number text,
  access_token_ciphertext text not null,
  api_version text not null default 'v23.0',
  verify_token text,
  status text not null default 'active' check (status in ('active','disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists whatsapp_accounts_workspace_idx on public.whatsapp_accounts(workspace_id);

-- Scope all existing customer data to a single legacy workspace before enabling client accounts.
insert into public.workspaces (name, slug)
values ('Avnor Media (Legacy)', 'avnor-legacy')
on conflict (slug) do nothing;

alter table public.contacts add column if not exists workspace_id uuid references public.workspaces(id);
alter table public.messages add column if not exists workspace_id uuid references public.workspaces(id);
alter table public.campaigns add column if not exists workspace_id uuid references public.workspaces(id);
alter table public.campaign_recipients add column if not exists workspace_id uuid references public.workspaces(id);

update public.contacts set workspace_id = (select id from public.workspaces where slug='avnor-legacy') where workspace_id is null;
update public.messages set workspace_id = (select id from public.workspaces where slug='avnor-legacy') where workspace_id is null;
update public.campaigns set workspace_id = (select id from public.workspaces where slug='avnor-legacy') where workspace_id is null;
update public.campaign_recipients set workspace_id = (select id from public.workspaces where slug='avnor-legacy') where workspace_id is null;

create index if not exists contacts_workspace_created_idx on public.contacts(workspace_id,created_at desc);
create index if not exists messages_workspace_created_idx on public.messages(workspace_id,created_at desc);
create index if not exists campaigns_workspace_created_idx on public.campaigns(workspace_id,created_at desc);
create index if not exists campaign_recipients_workspace_idx on public.campaign_recipients(workspace_id,campaign_id);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.whatsapp_accounts enable row level security;

-- No anon/authenticated policies are intentionally granted. The app accesses these
-- tables through its server-only Supabase service-role client after checking membership.
