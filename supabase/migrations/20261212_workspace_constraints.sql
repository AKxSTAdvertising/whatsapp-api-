alter table public.contacts drop constraint if exists contacts_wa_id_key;
create unique index if not exists contacts_workspace_wa_id_key on public.contacts(workspace_id,wa_id);
create unique index if not exists messages_workspace_wamid_key on public.messages(workspace_id,wamid) where wamid is not null;
alter table public.contacts alter column workspace_id set not null;
alter table public.messages alter column workspace_id set not null;
alter table public.campaigns alter column workspace_id set not null;
alter table public.campaign_recipients alter column workspace_id set not null;
alter table public.workspace_members add constraint workspace_members_user_unique unique(user_id);
