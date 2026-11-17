import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppelScreen } from "@/components/appel/appel-screen";
import { AppHeader } from "@/components/layout/app-header";
import { PageLoading } from "@/components/layout/page-loading";
import { jourParis } from "@/lib/format";
import { getAppel } from "@/server/repositories/appels";
import { getSeance } from "@/server/repositories/seances";
import { peutFaireAppel } from "@/server/services/appel";
import { enseignantConnecte, maintenant } from "@/server/services/contexte";
import { donneesEcranAppel } from "@/server/services/ecrans";

export const metadata: Metadata = { title: "Faire l'appel" };

async function Appel({ params }: Pick<PageProps<"/dashboard/appel/[seanceId]">, "params">) {
  const { seanceId } = await params;
  const [enseignant, instant, seance] = await Promise.all([
    enseignantConnecte(),
    maintenant(),
    getSeance(decodeURIComponent(seanceId)),
  ]);
  if (!seance || !peutFaireAppel(enseignant, seance, await getAppel(seance.id), instant)) notFound();

  return (
    <>
      <AppHeader enseignant={enseignant} jour={jourParis(instant)} />
      <AppelScreen {...await donneesEcranAppel(seance, enseignant, instant)} />
    </>
  );
}

export default function AppelPage({ params }: PageProps<"/dashboard/appel/[seanceId]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Appel params={params} />
    </Suspense>
  );
}
