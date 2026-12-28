-- ─────────────────────────────────────────────────────────────────────────────
-- Planification des 9 Reels « Entreprendre sans se ruiner » (Semaines 1 à 3)
-- À exécuter UNE FOIS dans l'éditeur SQL Supabase (projet tfonebgxfgnsvpjpxfhi).
--
-- PRÉREQUIS : téléverser d'abord les 9 vidéos dans le bucket public
--   marketing-images, dans un dossier  reels/  , nommées :
--   post01.mp4 post02.mp4 post03.mp4 post04.mp4 post05.mp4
--   post07.mp4 post08.mp4 post09.mp4 post10.mp4
--   (URL publique attendue : .../object/public/marketing-images/reels/<nom>.mp4)
--
-- ⚠️ Ces posts passeront en status='scheduled' : le CRON quotidien les PUBLIERA
--    AUTOMATIQUEMENT sur Instagram @groupesmartsolutions aux dates ci-dessous.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1) Autoriser le type 'reel' (la contrainte actuelle l'exclut)
alter table public.marketing_posts
  drop constraint if exists marketing_posts_media_type_check;
alter table public.marketing_posts
  add constraint marketing_posts_media_type_check
  check (media_type in ('feed', 'carousel', 'story', 'reel'));

-- 2) Insérer les 9 Reels programmés
insert into public.marketing_posts
  (segment, network, status, media_type, title, caption, hashtags, cta, image_url, scheduled_at)
values
-- ── Semaine 1 ──────────────────────────────────────────────────────────────
('entrepreneurs','instagram','scheduled','reel',
 'Reel — Création : ne paie pas sans comparer',
 'Créer son entreprise ne signifie pas forcément acheter la formule la plus chère. Prends le temps de comparer le contenu des offres, les frais externes et le niveau d''accompagnement. Le bon choix dépend de ton projet.

👉 Écris « CRÉATION » en DM pour présenter ton projet.',
 array['créationdentreprise','entrepreneur','autoentrepreneur','microentreprise','entreprendre'],
 'Écris « CRÉATION » en DM',
 'https://tfonebgxfgnsvpjpxfhi.supabase.co/storage/v1/object/public/marketing-images/reels/post01.mp4',
 '2027-01-04 09:00:00+01'),

('entrepreneurs','instagram','scheduled','reel',
 'Reel — Banque physique ou en ligne ?',
 'Il n''existe pas une banque idéale pour toutes les entreprises. Commence par lister tes opérations habituelles, puis compare les conditions tarifaires et les services.

💾 Enregistre ce comparatif.',
 array['banquepro','entrepreneur','gestion','finance','microentreprise'],
 null,
 'https://tfonebgxfgnsvpjpxfhi.supabase.co/storage/v1/object/public/marketing-images/reels/post04.mp4',
 '2027-01-06 09:00:00+01'),

('entrepreneurs','instagram','scheduled','reel',
 'Reel — Faut-il un expert-comptable ?',
 'Ne choisis pas ton accompagnement uniquement sur le prix. Identifie d''abord les obligations qui s''appliquent à ton entreprise et le niveau d''aide dont tu as besoin.

💬 Enregistre et pose tes questions en commentaire.',
 array['expertcomptable','comptabilité','entrepreneur','microentreprise','gestion'],
 null,
 'https://tfonebgxfgnsvpjpxfhi.supabase.co/storage/v1/object/public/marketing-images/reels/post07.mp4',
 '2027-01-08 09:00:00+01'),

-- ── Semaine 2 ──────────────────────────────────────────────────────────────
('entrepreneurs','instagram','scheduled','reel',
 'Reel — 5 erreurs à la création',
 'Le lancement ne se limite pas à obtenir un numéro d''immatriculation : choisis un cadre adapté, organise tes documents et anticipe les dépenses qui suivent.

💾 Enregistre et écris « DÉMARRER » si tu veux être accompagné.',
 array['créationdentreprise','entrepreneur','microentreprise','autoentrepreneur','entreprendre'],
 'Écris « DÉMARRER » en DM',
 'https://tfonebgxfgnsvpjpxfhi.supabase.co/storage/v1/object/public/marketing-images/reels/post02.mp4',
 '2027-01-11 09:00:00+01'),

('entrepreneurs','instagram','scheduled','reel',
 'Reel — 5 frais bancaires à surveiller',
 'Un tarif mensuel bas ne raconte pas toute l''histoire. Vérifie aussi les frais liés aux opérations que tu utilises vraiment.

💾 Enregistre ce rappel avant de choisir ta banque.',
 array['banquepro','frais','entrepreneur','gestion','finance'],
 null,
 'https://tfonebgxfgnsvpjpxfhi.supabase.co/storage/v1/object/public/marketing-images/reels/post05.mp4',
 '2027-01-13 09:00:00+01'),

('entrepreneurs','instagram','scheduled','reel',
 'Reel — Les documents à classer dès le départ',
 'Un classement simple fait gagner du temps quand tu dois retrouver un document ou préparer tes démarches. Mets en place tes dossiers avant que les papiers s''accumulent.

💾 Enregistre la checklist.',
 array['organisation','entrepreneur','administratif','gestion','microentreprise'],
 null,
 'https://tfonebgxfgnsvpjpxfhi.supabase.co/storage/v1/object/public/marketing-images/reels/post08.mp4',
 '2027-01-15 09:00:00+01'),

-- ── Semaine 3 ──────────────────────────────────────────────────────────────
('entrepreneurs','instagram','scheduled','reel',
 'Reel — Micro-entreprise : ce qu''il faut organiser',
 'La micro-entreprise bénéficie d''obligations simplifiées, mais pas d''une absence de formalités. Les règles dépendent de l''activité et de la situation.

💾 Enregistre cette checklist.',
 array['microentreprise','autoentrepreneur','entrepreneur','gestion','organisation'],
 null,
 'https://tfonebgxfgnsvpjpxfhi.supabase.co/storage/v1/object/public/marketing-images/reels/post03.mp4',
 '2027-01-18 09:00:00+01'),

('entrepreneurs','instagram','scheduled','reel',
 'Reel — Attention aux faux courriers officiels',
 'Après une immatriculation, vérifie chaque courrier et chaque demande de paiement. Certaines sollicitations sont commerciales et facultatives.

🔁 Partage à une personne qui vient de se lancer.',
 array['entrepreneur','vigilance','création','microentreprise','conseils'],
 null,
 'https://tfonebgxfgnsvpjpxfhi.supabase.co/storage/v1/object/public/marketing-images/reels/post09.mp4',
 '2027-01-20 09:00:00+01'),

('entrepreneurs','instagram','scheduled','reel',
 'Reel — Instagram ne remplace pas un site',
 'Les réseaux sociaux sont utiles, mais un site Internet peut devenir ton espace de présentation et de contact. Son efficacité dépend de son contenu et de sa visibilité.

👉 Envoie « SITE » en DM pour discuter de ton projet.',
 array['siteinternet','digital','entrepreneur','visibilité','web'],
 'Envoie « SITE » en DM',
 'https://tfonebgxfgnsvpjpxfhi.supabase.co/storage/v1/object/public/marketing-images/reels/post10.mp4',
 '2027-01-22 09:00:00+01');

-- Vérification :
-- select scheduled_at, title, status from public.marketing_posts
--   where media_type='reel' order by scheduled_at;
