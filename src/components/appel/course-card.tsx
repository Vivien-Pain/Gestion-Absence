import { Card } from "@/components/ui";
import { horaire } from "@/lib/format";
import type { Seance } from "@/lib/types";

const libelles: Record<Seance["etat"], string> = {
  "en-cours": "En cours",
  saisi: "Appel déjà fait",
  "non-saisi": "Appel non fait",
  "a-venir": "À venir",
};

interface CourseCardProps {
  seance: Seance;
  total: number;
}

export function CourseCard({ seance, total }: CourseCardProps) {
  return (
    <Card tone="deep" className="flex flex-col gap-2">
      <span className="inline-flex w-fit items-center gap-2 rounded-full bg-primary-deep-soft px-3 py-1 text-xs font-medium">
        {seance.etat === "en-cours" && <span className="size-2 rounded-full bg-live" aria-hidden="true" />}
        {libelles[seance.etat]} · {horaire(seance)}
      </span>
      <h1 className="text-xl font-bold leading-tight md:text-2xl">
        {seance.code} {seance.matiere}
      </h1>
      <p className="text-sm text-on-primary-deep-muted">
        {seance.groupe} · Salle {seance.salle} · {total} étudiants
      </p>
    </Card>
  );
}
