import { createServerClient } from "@supabase/ssr";

/**
 * Client Supabase à privilèges « service » : pour les tâches sans session
 * utilisateur (cron, jobs). Utilise la clé service_role et contourne la RLS.
 * Ne JAMAIS exposer côté navigateur.
 */
export function createServiceClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY manquant.");
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    cookies: {
      getAll() {
        return [];
      },
      setAll() {
        /* pas de session à écrire */
      },
    },
  });
}
