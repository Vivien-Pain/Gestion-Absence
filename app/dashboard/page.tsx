import type { Metadata } from "next";
import { Suspense } from "react";
import { AppelScreen } from "@/components/appel/appel-screen";
import { NoCourse } from "@/components/appel/no-course";
import { AppHeader } from "@/components/layout/app-header";
import { PageLoading } from "@/components/layout/page-loading";
import { jourParis } from "@/lib/format";
import { enseignantConnecte } from "@/server/enseignants";
import { maintenant } from "@/server/heure";
import { donneesAccueil, donneesEcranAppel } from "@/server/ecrans";
import { seanceEnCours } from "@/server/planning";

export const metadata: Metadata = { title: "Appel en cours" };

/** Accueil du tableau de bord : l'appel du cours en cours, sinon le prochain cours. */
async function Accueil() {
  const [enseignant, instant] = await Promise.all([enseignantConnecte(), maintenant()]);
  const seance = await seanceEnCours(enseignant, instant);

  return (
    <>
      <AppHeader enseignant={enseignant} jour={jourParis(instant)} />
      {seance ? (
        <AppelScreen {...await donneesEcranAppel(seance, enseignant, instant)} />
      ) : (
        <NoCourse {...await donneesAccueil(enseignant, instant)} />
      )}
    </>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Accueil />
    </Suspense>
  );
}
