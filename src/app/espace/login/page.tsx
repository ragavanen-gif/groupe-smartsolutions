import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/admin/AuthShell";
import { ClientLoginForm } from "@/components/espace/ClientLoginForm";

export const metadata: Metadata = {
  title: "Connexion — Espace client",
  robots: { index: false, follow: false },
};

export default function EspaceLoginPage() {
  return (
    <AuthShell>
      <Suspense fallback={null}>
        <ClientLoginForm />
      </Suspense>
    </AuthShell>
  );
}
