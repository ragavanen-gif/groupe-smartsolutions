import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/site/Logo";
import { LogoutButton } from "@/components/admin/LogoutButton";
import {
  getMarketingPosts,
  getPostStats,
  getCampaigns,
  getSocialAccounts,
} from "@/lib/marketing/actions";
import { isInstagramConfigured } from "@/lib/marketing/instagram";
import MarketingApp from "@/components/admin/marketing/MarketingApp";

export const metadata: Metadata = {
  title: "Réseaux sociaux",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminReseauxPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  let posts, stats, campaigns, accounts, igConfigured;
  let tablesReady = true;
  try {
    [posts, stats, campaigns, accounts, igConfigured] = await Promise.all([
      getMarketingPosts(),
      getPostStats(),
      getCampaigns(),
      getSocialAccounts(),
      isInstagramConfigured(),
    ]);
  } catch {
    tablesReady = false;
  }

  const aiConfigured = Boolean(process.env.ANTHROPIC_API_KEY);
  const imageConfigured = Boolean(
    process.env.REPLICATE_API_TOKEN ||
      process.env.GEMINI_API_KEY ||
      process.env.STABILITY_API_KEY
  );

  return (
    <main className="min-h-screen bg-ivory">
      <header className="sticky top-0 z-40 border-b border-plum/10 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 lg:px-8">
          <div className="flex items-center gap-3">
            <Logo variant="dark" className="h-9" />
            <span className="hidden rounded-full bg-plum-900 px-2.5 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-white sm:inline">
              Réseaux sociaux
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-sm text-plum-700 hover:text-pink"
            >
              <ArrowLeft size={15} /> Admin
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-10 lg:px-8">
        {tablesReady ? (
          <MarketingApp
            initialPosts={posts ?? []}
            initialStats={stats!}
            initialCampaigns={campaigns ?? []}
            initialAccounts={accounts ?? []}
            aiConfigured={aiConfigured}
            imageConfigured={imageConfigured}
            igConfigured={igConfigured ?? false}
          />
        ) : (
          <div className="rounded-3xl border border-amber-300 bg-amber-50 p-8 text-amber-900">
            <h1 className="font-heading text-2xl font-bold">
              Base de données à initialiser
            </h1>
            <p className="mt-2 text-sm leading-relaxed">
              Les tables du module Réseaux sociaux ne sont pas encore créées dans
              Supabase. Exécute le script SQL fourni (
              <code className="rounded bg-amber-100 px-1">
                supabase/marketing.sql
              </code>
              ) dans l&apos;éditeur SQL de ton projet Supabase, puis recharge cette
              page.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
