import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Chemins accessibles sans être connecté. */
const PUBLIC_PATHS = [
  "/admin/login",
  "/admin/forgot",
  "/admin/callback",
  "/espace/login",
  "/espace/forgot",
  "/espace/activer",
  "/espace/callback",
];

export async function middleware(request: NextRequest) {
  const response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const { pathname } = request.nextUrl;

  // Supabase pas encore configuré : on laisse passer (évite un crash).
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isEspace = pathname.startsWith("/espace");
  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  // Non connecté sur une zone protégée → login correspondant.
  if (!user && !isPublic) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = isEspace ? "/espace/login" : "/admin/login";
    redirectUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // Connecté : vérifie l'adéquation rôle / zone.
  if (user && !isPublic) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    const role = profile?.role ?? "client";
    const isStaff = role === "super_admin" || role === "admin" || role === "manager";

    // Client qui tente d'accéder à l'admin → son espace.
    if (pathname.startsWith("/admin") && !isStaff) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/espace";
      redirectUrl.search = "";
      return NextResponse.redirect(redirectUrl);
    }
    // Staff qui tente d'accéder à l'espace client → admin.
    if (isEspace && isStaff) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/admin";
      redirectUrl.search = "";
      return NextResponse.redirect(redirectUrl);
    }
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/espace/:path*"],
};
