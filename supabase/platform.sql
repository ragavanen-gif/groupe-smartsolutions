-- ============================================================================
--  Plateforme CRM + Portail client — Groupe Smart Solutions
--  À exécuter UNE SEULE FOIS dans l'éditeur SQL du projet Supabase.
--  Idempotent : réexécutable sans danger.
-- ============================================================================

-- ─── 1. Profils & rôles ──────────────────────────────────────────────────────
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'client'
              check (role in ('super_admin','admin','manager','client')),
  phone       text,
  company     text,
  created_at  timestamptz not null default now()
);

-- Création auto d'un profil à chaque nouvel utilisateur auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name')
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Back-fill : crée les profils manquants pour les utilisateurs déjà présents.
insert into public.profiles (id, email)
select u.id, u.email from auth.users u
on conflict (id) do nothing;

-- ─── 2. Helpers RLS (security definer : lecture du rôle sans récursion RLS) ────
create or replace function public.my_role()
returns text
language sql
security definer set search_path = public
stable
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.is_staff()
returns boolean
language sql
security definer set search_path = public
stable
as $$ select public.my_role() in ('super_admin','admin','manager') $$;

create or replace function public.is_admin()
returns boolean
language sql
security definer set search_path = public
stable
as $$ select public.my_role() in ('super_admin','admin') $$;

-- ─── 3. Projets ──────────────────────────────────────────────────────────────
create table if not exists public.projects (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  status             text not null default 'new'
                     check (status in ('new','contacted','in_progress','on_hold','done','lost')),
  title              text,
  project_type       text,
  domain             text,
  client_name        text,
  client_email       text,
  client_phone       text,
  company            text,
  budget             text,
  timeline           text,
  summary            text,
  quiz_answers       jsonb,
  assigned_manager_id uuid references public.profiles(id) on delete set null,
  client_id          uuid references public.profiles(id) on delete set null,
  invited_at         timestamptz
);
create index if not exists projects_manager_idx on public.projects(assigned_manager_id);
create index if not exists projects_client_idx  on public.projects(client_id);
create index if not exists projects_status_idx  on public.projects(status);

-- ─── 4. Documents ────────────────────────────────────────────────────────────
create table if not exists public.project_documents (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  name        text not null,
  path        text not null,
  size        bigint,
  mime        text,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists documents_project_idx on public.project_documents(project_id);

-- ─── 5. Messages ─────────────────────────────────────────────────────────────
create table if not exists public.project_messages (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  sender_id   uuid references public.profiles(id) on delete set null,
  body        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists messages_project_idx on public.project_messages(project_id, created_at);

-- ─── 6. Journal / timeline ───────────────────────────────────────────────────
create table if not exists public.project_events (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  type        text,
  label       text,
  actor_id    uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists events_project_idx on public.project_events(project_id, created_at);

-- ─── 7. Accès à un projet (helper partagé par les RLS enfants) ─────────────────
create or replace function public.can_access_project(p_project uuid)
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project
      and (
        public.is_admin()
        or p.assigned_manager_id = auth.uid()
        or p.client_id = auth.uid()
      )
  )
$$;

-- ─── 8. Row Level Security ─────────────────────────────────────────────────────
alter table public.profiles          enable row level security;
alter table public.projects          enable row level security;
alter table public.project_documents enable row level security;
alter table public.project_messages  enable row level security;
alter table public.project_events    enable row level security;

-- profiles : chacun lit/maj sa ligne ; staff lit tout ; admin gère tout.
drop policy if exists profiles_self_read   on public.profiles;
drop policy if exists profiles_self_update on public.profiles;
drop policy if exists profiles_staff_read  on public.profiles;
drop policy if exists profiles_admin_all   on public.profiles;
create policy profiles_self_read   on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_self_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_staff_read  on public.profiles for select to authenticated using (public.is_staff());
create policy profiles_admin_all   on public.profiles for all    to authenticated using (public.is_admin()) with check (public.is_admin());

-- projects : admin tout ; manager = assignés ; client = les siens.
drop policy if exists projects_admin_all      on public.projects;
drop policy if exists projects_manager_select on public.projects;
drop policy if exists projects_manager_update on public.projects;
drop policy if exists projects_client_select  on public.projects;
create policy projects_admin_all      on public.projects for all    to authenticated using (public.is_admin()) with check (public.is_admin());
create policy projects_manager_select on public.projects for select to authenticated using (assigned_manager_id = auth.uid());
create policy projects_manager_update on public.projects for update to authenticated using (assigned_manager_id = auth.uid()) with check (assigned_manager_id = auth.uid());
create policy projects_client_select  on public.projects for select to authenticated using (client_id = auth.uid());

-- documents / messages / events : accès si membre du projet parent.
drop policy if exists documents_access on public.project_documents;
create policy documents_access on public.project_documents for all to authenticated
  using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

drop policy if exists messages_access on public.project_messages;
create policy messages_access on public.project_messages for all to authenticated
  using (public.can_access_project(project_id)) with check (public.can_access_project(project_id));

drop policy if exists events_select on public.project_events;
drop policy if exists events_staff_write on public.project_events;
create policy events_select on public.project_events for select to authenticated using (public.can_access_project(project_id));
create policy events_staff_write on public.project_events for insert to authenticated with check (public.is_staff() and public.can_access_project(project_id));

-- ─── 9. Resserrage RLS marketing (staff uniquement, plus « tout authentifié ») ─
do $$
begin
  if to_regclass('public.marketing_posts') is not null then
    execute 'drop policy if exists "admin_all" on public.marketing_posts';
    execute 'create policy "staff_all" on public.marketing_posts for all to authenticated using (public.is_staff()) with check (public.is_staff())';
  end if;
  if to_regclass('public.marketing_campaigns') is not null then
    execute 'drop policy if exists "admin_all" on public.marketing_campaigns';
    execute 'create policy "staff_all" on public.marketing_campaigns for all to authenticated using (public.is_staff()) with check (public.is_staff())';
  end if;
  if to_regclass('public.marketing_social_accounts') is not null then
    execute 'drop policy if exists "admin_all" on public.marketing_social_accounts';
    execute 'create policy "staff_all" on public.marketing_social_accounts for all to authenticated using (public.is_staff()) with check (public.is_staff())';
  end if;
end $$;

-- ─── 10. Realtime (messagerie instantanée) ────────────────────────────────────
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_messages'
  ) then
    alter publication supabase_realtime add table public.project_messages;
  end if;
end $$;

-- ─── 11. Storage : bucket privé des documents projet ──────────────────────────
insert into storage.buckets (id, name, public)
values ('project-documents', 'project-documents', false)
on conflict (id) do nothing;

-- Accès Storage : staff et clients ayant accès au projet (dossier = projects/{project_id}/...)
drop policy if exists project_docs_read   on storage.objects;
drop policy if exists project_docs_write  on storage.objects;
drop policy if exists project_docs_delete on storage.objects;
create policy project_docs_read on storage.objects for select to authenticated
  using (
    bucket_id = 'project-documents'
    and public.can_access_project( (split_part(name, '/', 2))::uuid )
  );
create policy project_docs_write on storage.objects for insert to authenticated
  with check (
    bucket_id = 'project-documents'
    and public.is_staff()
    and public.can_access_project( (split_part(name, '/', 2))::uuid )
  );
create policy project_docs_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'project-documents'
    and public.is_staff()
    and public.can_access_project( (split_part(name, '/', 2))::uuid )
  );

-- ─── 12. Seed : le compte principal devient super_admin ───────────────────────
update public.profiles set role = 'super_admin'
where email = 'contact@groupesmartsolutions.fr';

-- ============================================================================
--  Fin. (Les chemins Storage attendus : projects/{project_id}/{fichier})
-- ============================================================================
