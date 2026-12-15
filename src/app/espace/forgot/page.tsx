import type { Metadata } from "next";
import { AuthShell } from "@/components/admin/AuthShell";
import { ClientForgotForm } from "@/components/espace/ClientForgotForm";

export const metadata: Metadata = {
  title: "Mot de passe oublié — Espace client",
  robots: { index: false, follow: false },
};

export default function EspaceForgotPage() {
  return (
    <AuthShell>
      <ClientForgotForm />
    </AuthShell>
  );
}
