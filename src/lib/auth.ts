import { createClient } from "@/lib/supabase/server";

export type Role = "super_admin" | "admin" | "manager" | "client";

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: Role;
  phone: string | null;
  company: string | null;
  created_at: string;
};

/** Profil (avec rôle) de l'utilisateur connecté, ou null. */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (data) return data as Profile;

  // Repli : profil pas encore créé (trigger). On renvoie un profil minimal.
  return {
    id: user.id,
    email: user.email ?? null,
    full_name: null,
    role: "client",
    phone: null,
    company: null,
    created_at: new Date().toISOString(),
  };
}

export const isStaffRole = (r?: Role | null) =>
  r === "super_admin" || r === "admin" || r === "manager";
export const isAdminRole = (r?: Role | null) => r === "super_admin" || r === "admin";

/** Exige un utilisateur staff (super_admin/admin/manager). */
export async function requireStaff(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile || !isStaffRole(profile.role)) throw new Error("Accès refusé.");
  return profile;
}

/** Exige un administrateur (super_admin/admin). */
export async function requireAdmin(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile || !isAdminRole(profile.role)) throw new Error("Accès refusé.");
  return profile;
}

/** Exige le super administrateur. */
export async function requireSuperAdmin(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile || profile.role !== "super_admin") throw new Error("Accès refusé.");
  return profile;
}

/** Exige un client connecté. */
export async function requireClient(): Promise<Profile> {
  const profile = await getProfile();
  if (!profile || profile.role !== "client") throw new Error("Accès refusé.");
  return profile;
}
