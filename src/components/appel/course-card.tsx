import { Card } from "@/components/ui";
import { horaire, jourCourt, jourParis, libelleType } from "@/lib/format";
import type { EtatSeance, SeanceVue } from "@/types";

const libelles: Record<EtatSeance, string> = {
  "en-cours": "En cours",
  saisi: "Appel déjà fait",
  "non-saisi": "Appel non fait",
  "a-venir": "À venir",
  annule: "Annulé",
  "sans-appel": "Sans appel",
};

interface CourseCardProps {
  vue: SeanceVue;
  total: number;
}

export function CourseCard({ vue, total }: CourseCardProps) {
  const { seance, etat, groupes } = vue;

  return (
    <Card tone="deep" className="flex flex-col gap-2">
      <span className="inline-flex w-fit items-center gap-2 rounded-full bg-primary-deep-soft px-3 py-1 text-xs font-medium">
        {etat === "en-cours" && <span className="size-2 rounded-full bg-live" aria-hidden="true" />}
        {libelles[etat]} · {jourCourt(jourParis(seance.debut))} · {horaire(seance)}
      </span>
      <h1 className="text-xl font-bold leading-tight md:text-2xl">
        {seance.matiere} · {libelleType(seance.type)}
      </h1>
      <p className="text-sm text-on-primary-deep-muted">
        {groupes}
        {seance.salle && ` · Salle ${seance.salle}`} · {total} étudiants
        {seance.enseignants.length > 0 && ` · ${seance.enseignants.join(", ")}`}
      </p>
    </Card>
  );
}
