-- ─────────────────────────────────────────────────────────────────────────────
-- Migration : activer les Reels (vidéos) dans le studio marketing.
-- À exécuter UNE fois dans l'éditeur SQL Supabase (projet tfonebgxfgnsvpjpxfhi).
-- Idempotente : peut être relancée sans risque.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1) Autoriser le type de média 'reel' (vidéo verticale) en plus de feed/carousel/story.
alter table public.marketing_posts
  drop constraint if exists marketing_posts_media_type_check;
alter table public.marketing_posts
  add constraint marketing_posts_media_type_check
  check (media_type in ('feed', 'carousel', 'story', 'reel'));

-- 2) Le bucket public `marketing-images` héberge aussi les vidéos (MP4).
--    On relève la limite de taille par fichier à 100 Mo (les images restent OK).
--    mime_types = null → tous types acceptés (image/* et video/*).
update storage.buckets
  set public = true,
      file_size_limit = 104857600,   -- 100 Mo
      allowed_mime_types = null
  where id = 'marketing-images';

-- (Le bucket doit déjà exister : il est créé par marketing-media.sql.)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marketing-images', 'marketing-images', true, 104857600, null)
on conflict (id) do nothing;
