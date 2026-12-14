-- ============================================================================
--  Module « Réseaux sociaux » — Groupe Smart Solutions
--  À exécuter dans l'éditeur SQL de ton projet Supabase (une seule fois).
-- ============================================================================

-- ─── Publications ────────────────────────────────────────────────────────────
create table if not exists public.marketing_posts (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  segment         text not null,
  network         text not null,
  status          text not null default 'draft',
  title           text,
  caption         text,
  hashtags        text[],
  cta             text,
  image_url       text,
  image_prompt    text,
  scheduled_at    timestamptz,
  published_at    timestamptz,
  approved_at     timestamptz,
  rejected_reason text,
  campaign_id     uuid,
  generation_data jsonb,
  publish_log     jsonb
);

-- ─── Campagnes ──────────────────────────────────────────────────────────────
create table if not exists public.marketing_campaigns (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null,
  objective   text,
  segment     text,
  networks    text[],
  date_start  timestamptz,
  date_end    timestamptz,
  status      text not null default 'draft'
);

-- ─── Comptes réseaux ──────────────────────────────────────────────────────────
create table if not exists public.marketing_social_accounts (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  network      text not null,
  account_name text,
  profile_url  text,
  status       text not null default 'connected'
);

-- ─── Row Level Security ────────────────────────────────────────────────────────
-- L'admin est le seul utilisateur authentifié : accès complet pour 'authenticated',
-- aucun accès public (anon).
alter table public.marketing_posts            enable row level security;
alter table public.marketing_campaigns        enable row level security;
alter table public.marketing_social_accounts  enable row level security;

drop policy if exists "admin_all" on public.marketing_posts;
create policy "admin_all" on public.marketing_posts
  for all to authenticated using (true) with check (true);

drop policy if exists "admin_all" on public.marketing_campaigns;
create policy "admin_all" on public.marketing_campaigns
  for all to authenticated using (true) with check (true);

drop policy if exists "admin_all" on public.marketing_social_accounts;
create policy "admin_all" on public.marketing_social_accounts
  for all to authenticated using (true) with check (true);

-- ─── (Optionnel) Publication automatique Instagram ──────────────────────────────
-- Nécessaire uniquement si tu actives la publication auto Instagram.
-- Crée un bucket public pour héberger les images envoyées à l'API Meta :
--
--   insert into storage.buckets (id, name, public)
--   values ('marketing-images', 'marketing-images', true)
--   on conflict (id) do nothing;
--
--   create policy "admin_upload" on storage.objects
--     for insert to authenticated
--     with check (bucket_id = 'marketing-images');
