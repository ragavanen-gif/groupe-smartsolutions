-- ═══════════════════════════════════════════════════════════════════════════
-- Prise de rendez-vous téléphoniques (disponibilités + réservations)
-- À exécuter une fois dans l'éditeur SQL Supabase (après platform.sql).
-- Dépend des helpers RLS : public.is_staff(), public.is_admin().
-- ═══════════════════════════════════════════════════════════════════════════

-- ─── 1. Disponibilités récurrentes (par conseiller) ───────────────────────────
create table if not exists public.availability_rules (
  id          uuid primary key default gen_random_uuid(),
  staff_id    uuid not null references public.profiles(id) on delete cascade,
  weekday     int  not null check (weekday between 0 and 6),        -- 0 = dimanche … 6 = samedi
  start_min   int  not null check (start_min between 0 and 1439),   -- minutes depuis minuit (heure de Paris)
  end_min     int  not null check (end_min between 1 and 1440),
  created_at  timestamptz not null default now(),
  check (end_min > start_min)
);
create index if not exists avail_rules_staff_idx on public.availability_rules(staff_id);

-- ─── 2. Exceptions ponctuelles (ouverture / blocage) par conseiller ───────────
create table if not exists public.availability_exceptions (
  id          uuid primary key default gen_random_uuid(),
  staff_id    uuid not null references public.profiles(id) on delete cascade,
  day         date not null,
  start_min   int  not null check (start_min between 0 and 1439),
  end_min     int  not null check (end_min between 1 and 1440),
  kind        text not null default 'block' check (kind in ('open','block')),
  created_at  timestamptz not null default now(),
  check (end_min > start_min)
);
create index if not exists avail_exc_staff_idx on public.availability_exceptions(staff_id, day);

-- ─── 3. Rendez-vous (réservés publiquement, attribués par l'admin) ────────────
create table if not exists public.appointments (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  starts_at         timestamptz not null,
  duration_min      int  not null default 30,
  name              text not null,
  email             text not null,
  phone             text,
  topic             text,
  status            text not null default 'pending'
                    check (status in ('pending','confirmed','done','cancelled')),
  assigned_staff_id uuid references public.profiles(id) on delete set null,
  notes             text
);
create index if not exists appointments_start_idx    on public.appointments(starts_at);
create index if not exists appointments_assigned_idx on public.appointments(assigned_staff_id);
create index if not exists appointments_status_idx   on public.appointments(status);

-- ─── 4. RLS ───────────────────────────────────────────────────────────────────
alter table public.availability_rules      enable row level security;
alter table public.availability_exceptions enable row level security;
alter table public.appointments            enable row level security;

-- Disponibilités : chaque conseiller gère les siennes ; les admins voient/éditent tout.
-- (Le calcul des créneaux publics passe par le service role, qui ignore la RLS.)
drop policy if exists avail_rules_manage on public.availability_rules;
create policy avail_rules_manage on public.availability_rules for all to authenticated
  using (staff_id = auth.uid() or public.is_admin())
  with check (staff_id = auth.uid() or public.is_admin());

drop policy if exists avail_exc_manage on public.availability_exceptions;
create policy avail_exc_manage on public.availability_exceptions for all to authenticated
  using (staff_id = auth.uid() or public.is_admin())
  with check (staff_id = auth.uid() or public.is_admin());

-- Rendez-vous : admins = tout ; chargé de projet = ceux qui lui sont attribués.
-- (L'insertion publique passe par le service role.)
drop policy if exists appt_admin_all on public.appointments;
create policy appt_admin_all on public.appointments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists appt_manager_select on public.appointments;
create policy appt_manager_select on public.appointments for select to authenticated
  using (assigned_staff_id = auth.uid());

drop policy if exists appt_manager_update on public.appointments;
create policy appt_manager_update on public.appointments for update to authenticated
  using (assigned_staff_id = auth.uid()) with check (assigned_staff_id = auth.uid());
