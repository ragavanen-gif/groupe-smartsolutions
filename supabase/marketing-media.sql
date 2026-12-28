-- ─────────────────────────────────────────────────────────────────────────────
-- Migration : support carrousels + stories pour le studio marketing.
-- À exécuter une fois dans l'éditeur SQL Supabase (projet tfonebgxfgnsvpjpxfhi).
-- ─────────────────────────────────────────────────────────────────────────────

-- 1) Type de média du post : feed (image unique), carousel, story, reel (vidéo).
alter table public.marketing_posts
  add column if not exists media_type text not null default 'feed';

alter table public.marketing_posts
  drop constraint if exists marketing_posts_media_type_check;
alter table public.marketing_posts
  add constraint marketing_posts_media_type_check
  check (media_type in ('feed', 'carousel', 'story', 'reel'));

-- 2) Images multiples (carrousel). image_url reste utilisé pour feed/story
--    et comme vignette de prévisualisation.
alter table public.marketing_posts
  add column if not exists image_urls text[];

-- 3) Bucket public pour héberger les images envoyées à l'API Meta
--    (l'API récupère l'image par URL : elle doit être accessible publiquement).
insert into storage.buckets (id, name, public)
values ('marketing-images', 'marketing-images', true)
on conflict (id) do update set public = true;

drop policy if exists "marketing_images_admin_upload" on storage.objects;
create policy "marketing_images_admin_upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'marketing-images');

drop policy if exists "marketing_images_public_read" on storage.objects;
create policy "marketing_images_public_read" on storage.objects
  for select to public
  using (bucket_id = 'marketing-images');
