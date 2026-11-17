import { MissedCalls } from "@/components/cours/missed-calls";
import { ButtonLink, Card } from "@/components/ui";
import { heureParis, jourCourt, jourParis, libelleType } from "@/lib/format";
import type { SeanceVue } from "@/types";

interface NoCourseProps {
  prochaine: SeanceVue | undefined;
  nonSaisies: SeanceVue[];
}

/** Accueil quand l'enseignant n'a pas de cours en ce moment. */
export function NoCourse({ prochaine, nonSaisies }: NoCourseProps) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-6 md:px-6 md:py-12">
      <Card className="flex flex-col gap-4 md:p-8">
        <h1 className="text-2xl font-bold">Pas de cours en ce moment</h1>
        {prochaine ? (
          <div className="flex flex-col gap-1 rounded-xl bg-background p-4">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Prochain cours</span>
            <span className="font-semibold">
              {jourCourt(jourParis(prochaine.seance.debut))} · {heureParis(prochaine.seance.debut)} · {prochaine.seance.matiere}{" "}
              {libelleType(prochaine.seance.type)}
            </span>
            <span className="text-sm text-ink-soft">
              {prochaine.groupes}
              {prochaine.seance.salle && ` · Salle ${prochaine.seance.salle}`}
            </span>
          </div>
        ) : (
          <p className="text-ink-muted">Aucun cours à venir dans le planning.</p>
        )}
        <ButtonLink href="/dashboard/cours" variant="secondary" className="w-full sm:w-fit">
          Voir mes cours
        </ButtonLink>
      </Card>
      <MissedCalls vues={nonSaisies} />
    </main>
  );
}
