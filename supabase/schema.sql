-- =====================================================
-- Avnor WhatsApp Dashboard — Supabase schema
-- Supabase > SQL Editor me ye pura paste karke RUN karo
-- =====================================================

-- Contacts: har wo number jisse baat hui
create table if not exists contacts (
  id            bigserial primary key,
  wa_id         text unique not null,
  name          text,
  tags          text[] default '{}',
  opted_in      boolean default true,
  last_inbound  timestamptz,
  last_outbound timestamptz,
  created_at    timestamptz default now()
);

-- Messages: bheja hua aur aaya hua, dono
create table if not exists messages (
  id            bigserial primary key,
  wa_id         text not null,
  direction     text not null check (direction in ('out','in')),
  kind          text not null default 'text',
  body          text,
  template_name text,
  wamid         text,
  status        text default 'sent',
  error         text,
  campaign_id   bigint,
  created_at    timestamptz default now()
);

create index if not exists messages_wa_id_idx    on messages (wa_id, created_at desc);
create index if not exists messages_created_idx  on messages (created_at desc);
create index if not exists messages_dir_idx      on messages (direction, created_at desc);

-- Campaigns: bulk bhejne ka record
create table if not exists campaigns (
  id            bigserial primary key,
  name          text,
  template_name text,
  language      text,
  total         int default 0,
  sent          int default 0,
  failed        int default 0,
  status        text default 'running',
  created_at    timestamptz default now()
);

-- Campaign ka har recipient
create table if not exists campaign_recipients (
  id          bigserial primary key,
  campaign_id bigint references campaigns(id) on delete cascade,
  wa_id       text not null,
  vars        text[] default '{}',
  status      text default 'pending',
  wamid       text,
  error       text,
  sent_at     timestamptz
);

create index if not exists camp_rec_idx on campaign_recipients (campaign_id);

-- RLS on: sirf service role key (jo sirf server pe hai) likh-padh sakti hai
alter table contacts            enable row level security;
alter table messages            enable row level security;
alter table campaigns           enable row level security;
alter table campaign_recipients enable row level security;

-- CRM-compatible fields: same CSV structure as the UnboxedThinking lead workspace.
alter table contacts add column if not exists business_name text;
alter table contacts add column if not exists niche text;
alter table contacts add column if not exists founder text;
alter table contacts add column if not exists email text;
alter table contacts add column if not exists address text;
alter table contacts add column if not exists website text;
alter table contacts add column if not exists rating text;
alter table contacts add column if not exists reviews text;
alter table contacts add column if not exists website_status text;
alter table contacts add column if not exists digital_score text;
alter table contacts add column if not exists lead_priority text;
