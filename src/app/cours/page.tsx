import type { Metadata } from "next";
import { DayView, type Journee } from "@/components/cours/day-view";
import { MissedCalls } from "@/components/cours/missed-calls";
import { ReplacementSearch } from "@/components/cours/replacement-search";
import { AppHeader } from "@/components/layout/app-header";
import { ButtonLink, ChevronLeftIcon } from "@/components/ui";
import { jourCourt } from "@/lib/format";
import {
  AUJOURDHUI,
  getSeancesDuJour,
  getSeancesNonSaisies,
  intervenantConnecte,
  joursDisponibles,
} from "@/lib/mock-data";

export const metadata: Metadata = { title: "Mes cours" };

export default function CoursPage() {
  const journees: Journee[] = joursDisponibles.map((jour) => ({
    jour,
    label: jour === AUJOURDHUI ? `Aujourd'hui · ${jourCourt(jour).toLowerCase()}` : jourCourt(jour),
    seances: getSeancesDuJour(jour),
  }));
  const indexAujourdhui = Math.max(0, joursDisponibles.indexOf(AUJOURDHUI));

  return (
    <>
      <AppHeader intervenant={intervenantConnecte} jour={AUJOURDHUI} />
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-4 md:px-6 md:py-6">
        <ButtonLink href="/" variant="ghost" className="w-fit px-2">
          <ChevronLeftIcon />
          Retour à l&apos;appel en cours
        </ButtonLink>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <DayView journees={journees} indexInitial={indexAujourdhui} />
          </div>
          <aside className="flex flex-col gap-4 lg:w-80">
            <MissedCalls seances={getSeancesNonSaisies()} />
            <ReplacementSearch />
            <p className="text-sm text-ink-muted">
              Un appel se modifie librement jusqu&apos;au soir. Après, un motif est demandé.
            </p>
          </aside>
        </div>
      </main>
    </>
  );
}
