import type { Metadata } from "next";
import { AuthShell } from "@/components/admin/AuthShell";
import { ClientResetForm } from "@/components/espace/ClientResetForm";

export const metadata: Metadata = {
  title: "Activer mon accès — Espace client",
  robots: { index: false, follow: false },
};

export default function EspaceActiverPage() {
  return (
    <AuthShell>
      <ClientResetForm />
    </AuthShell>
  );
}
