import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppelScreen } from "@/components/appel/appel-screen";
import { AppHeader } from "@/components/layout/app-header";
import { PageLoading } from "@/components/layout/page-loading";
import { jourParis } from "@/lib/format";
import { getAppel, peutFaireAppel } from "@/server/absences";
import { donneesEcranAppel } from "@/server/ecrans";
import { enseignantConnecte } from "@/server/enseignants";
import { maintenant } from "@/server/heure";
import { getSeance } from "@/server/planning";

export const metadata: Metadata = { title: "Faire l'appel" };

async function Appel({ params }: Pick<PageProps<"/dashboard/appel/[seanceId]">, "params">) {
  const { seanceId } = await params;
  // L'heure d'abord : elle rend la page dynamique avant que le planning (qui lit Date.now() pour son cache) soit consulté.
  const [enseignant, instant] = await Promise.all([enseignantConnecte(), maintenant()]);
  const seance = await getSeance(decodeURIComponent(seanceId));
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
