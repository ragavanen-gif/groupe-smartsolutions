import type { Metadata } from "next";
import { Phone } from "lucide-react";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { BookingWidget } from "@/components/site/BookingWidget";

export const metadata: Metadata = {
  title: "Prendre un rendez-vous téléphonique — Groupe Smart Solutions",
  description:
    "Réservez un appel téléphonique avec un conseiller Groupe Smart Solutions : choisissez un créneau et nous vous rappelons.",
};

export const dynamic = "force-dynamic";

export default function BookingPage() {
  return (
    <main className="overflow-x-hidden bg-ivory">
      <Header />

      <section className="relative isolate bg-ivory pt-32 pb-24">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(233,30,99,0.12),transparent_70%)]" />
          <div className="absolute -left-20 top-40 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(41,171,226,0.08),transparent_70%)]" />
        </div>

        <div className="relative mx-auto grid w-full max-w-6xl items-start gap-12 px-5 lg:grid-cols-[1fr_1.1fr] lg:px-8">
          <div className="animate-fade-up min-w-0 lg:pt-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-pink/25 bg-pink/10 px-4 py-1.5 text-xs font-semibold text-pink-dark">
              <Phone size={13} /> Rendez-vous téléphonique
            </span>
            <h1 className="mt-6 font-heading text-4xl font-extrabold leading-[1.08] text-plum-900 sm:text-5xl">
              Échangeons de vive voix sur votre projet
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-plum-700/85">
              Choisissez le créneau qui vous convient : un conseiller vous rappelle
              pour un échange d'environ 30 minutes, sans engagement.
            </p>
            <ul className="mt-8 space-y-3 text-sm text-plum-700">
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-pink" />
                Un échange personnalisé pour cerner votre besoin.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-pink" />
                Des pistes concrètes adaptées à votre situation.
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-pink" />
                Aucun engagement : vous décidez de la suite.
              </li>
            </ul>
          </div>

          <div className="animate-fade-up min-w-0">
            <BookingWidget />
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
