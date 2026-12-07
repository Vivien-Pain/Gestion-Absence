import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminHeader } from "@/components/admin/admin-header";
import { ClassementAbsences } from "@/components/admin/classement-absences";
import { FiltresStatistiques } from "@/components/admin/filtres-statistiques";
import { LegendeRepartition } from "@/components/admin/legende-repartition";
import { PageLoading } from "@/components/layout/page-loading";
import { Card, Stat } from "@/components/ui";
import { adminConnecte } from "@/server/connexion";
import { donneesStatistiques } from "@/server/ecrans";
import { maintenant } from "@/server/heure";

export const metadata: Metadata = { title: "Statistiques des absences" };

async function Statistiques({ searchParams }: Pick<PageProps<"/admin/statistiques">, "searchParams">) {
  const instant = await maintenant();
  const admin = await adminConnecte();
  const d = await donneesStatistiques(await searchParams, instant);
  const periode = `${d.semestre ?? "Tous les semestres"} · ${d.annee}`;

  return (
    <>
      <AdminHeader email={admin} />
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold md:text-3xl">Absences par semestre</h1>
          <p className="text-ink-muted">
            {periode}. Seules les absences comptent (pas les retards) ; une absence en attente dont le délai de 48 h est
            passé compte comme non justifiée.
          </p>
        </div>

        <FiltresStatistiques annee={d.annee} semestre={d.semestre} justification={d.justification} annees={d.options.annees} />

        <Card className="flex flex-col gap-4">
          <section aria-label="Chiffres clés" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat value={d.totalAbsences} label="Absences" />
          <Stat value={d.repartition.justifiee} label="Justifiées" />
          <Stat value={d.repartition.enAttente} label="En attente" tone="retard" />
          <Stat value={d.repartition.nonJustifiee} label="Non justifiées" tone="absent" />
          </section>
          <LegendeRepartition />
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <ClassementAbsences
            titre="Étudiants le plus souvent absents"
            description="Les étudiants qui cumulent le plus d'absences sur la période (10 au plus)."
            lignes={d.etudiants.map((e) => ({
              cle: e.etudiantId,
              libelle: `${e.nom} ${e.prenom}`,
              detail: e.groupe,
              repartition: e,
            }))}
          />
          <ClassementAbsences
            titre="Cours où l'on s'absente le plus"
            description="Ressources et SAÉ classées par nombre d'absences, avec le taux d'absence sur les appels enregistrés."
            lignes={d.ressources.map((r) => ({
              cle: r.matiere,
              libelle: r.matiere,
              detail: `${r.cours} cours appelé${r.cours > 1 ? "s" : ""} · taux d'absence ${r.taux.toLocaleString("fr-FR")} %`,
              repartition: r,
            }))}
          />
        </div>
      </main>
    </>
  );
}

export default function StatistiquesPage({ searchParams }: PageProps<"/admin/statistiques">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Statistiques searchParams={searchParams} />
    </Suspense>
  );
}
