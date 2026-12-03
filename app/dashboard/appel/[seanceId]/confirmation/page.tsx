import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Recap } from "@/components/appel/recap";
import { AppHeader } from "@/components/layout/app-header";
import { PageLoading } from "@/components/layout/page-loading";
import { jourParis } from "@/lib/format";
import { donneesRecap } from "@/server/ecrans";
import { enseignantConnecte } from "@/server/connexion";
import { maintenant } from "@/server/heure";
import { getSeance } from "@/server/planning";

export const metadata: Metadata = { title: "Appel enregistré" };

async function Confirmation({ params }: Pick<PageProps<"/dashboard/appel/[seanceId]/confirmation">, "params">) {
  const { seanceId } = await params;
  const instant = await maintenant();
  const [enseignant, seance] = await Promise.all([
    enseignantConnecte(),
    getSeance(decodeURIComponent(seanceId)),
  ]);
  if (!seance) notFound();

  const donnees = await donneesRecap(seance, enseignant, instant);
  // Pas encore d'appel pour cette séance : retour à la saisie.
  if (!donnees) redirect(`/dashboard/appel/${encodeURIComponent(seance.id)}`);

  return (
    <>
      <AppHeader enseignant={enseignant} jour={jourParis(instant)} />
      <main className="mx-auto w-full max-w-5xl px-4 py-6 md:px-6 md:py-12">
        <Recap {...donnees} />
      </main>
    </>
  );
}

export default function ConfirmationPage({ params }: PageProps<"/dashboard/appel/[seanceId]/confirmation">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Confirmation params={params} />
    </Suspense>
  );
}
