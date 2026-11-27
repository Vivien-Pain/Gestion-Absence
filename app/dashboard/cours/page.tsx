import type { Metadata } from "next";
import { Suspense } from "react";
import { DayNav } from "@/components/cours/day-nav";
import { MissedCalls } from "@/components/cours/missed-calls";
import { ReplacementSearch } from "@/components/cours/replacement-search";
import { AppHeader } from "@/components/layout/app-header";
import { PageLoading } from "@/components/layout/page-loading";
import { SessionItem } from "@/components/seances/session-item";
import { ChevronLeft } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { jourParis } from "@/lib/format";
import { enseignantConnecte } from "@/server/enseignants";
import { maintenant } from "@/server/heure";
import { donneesMesCours } from "@/server/ecrans";

export const metadata: Metadata = { title: "Mes cours" };

function premier(valeur: string | string[] | undefined): string | undefined {
  return Array.isArray(valeur) ? valeur[0] : valeur;
}

async function MesCours({ searchParams }: Pick<PageProps<"/dashboard/cours">, "searchParams">) {
  const params = await searchParams;
  const recherche = premier(params.q) ?? "";
  const [enseignant, instant] = await Promise.all([enseignantConnecte(), maintenant()]);
  const aujourdhui = jourParis(instant);
  const d = await donneesMesCours(enseignant, instant, premier(params.jour), recherche);

  return (
    <>
      <AppHeader enseignant={enseignant} jour={aujourdhui} />
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-4 md:px-6 md:py-6">
        <ButtonLink href="/dashboard" variant="ghost" className="w-fit px-2">
          <ChevronLeft className="size-5" />
          Retour à l&apos;accueil
        </ButtonLink>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <section className="flex min-w-0 flex-1 flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl font-bold">Mes cours</h1>
              <DayNav jour={d.jour} aujourdhui={aujourdhui} jourPrecedent={d.jourPrecedent} jourSuivant={d.jourSuivant} />
            </div>
            <div className="flex flex-col gap-2.5">
              {d.vues.length === 0 ? (
                <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-ink-muted">
                  Aucun cours ce jour-là. Utilisez les flèches pour aller au jour de cours le plus proche.
                </p>
              ) : (
                d.vues.map((vue) => <SessionItem key={vue.seance.id} vue={vue} />)
              )}
            </div>
          </section>
          <aside className="flex flex-col gap-4 lg:w-80">
            <MissedCalls vues={d.nonSaisies} />
            <ReplacementSearch recherche={recherche} resultats={d.remplacements} jour={d.jour} />
            <p className="text-sm text-ink-muted">
              Un appel se modifie librement jusqu&apos;au soir. Après, un motif est demandé.
            </p>
          </aside>
        </div>
      </main>
    </>
  );
}

export default function CoursPage({ searchParams }: PageProps<"/dashboard/cours">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <MesCours searchParams={searchParams} />
    </Suspense>
  );
}
