import { ButtonLink, Card } from "@/components/ui";
import { heureParis, jourCourt, jourParis, libelleType, pluriel } from "@/lib/format";
import type { SeanceVue } from "@/types";

export function MissedCalls({ vues }: { vues: SeanceVue[] }) {
  if (vues.length === 0) return null;

  return (
    <Card tone="warning" className="flex flex-col gap-3">
      <h2 className="font-bold text-primary-hover">
        {pluriel(vues.length, "appel")} non {vues.length > 1 ? "faits" : "fait"}
      </h2>
      <ul className="flex flex-col gap-3">
        {vues.slice(0, 5).map(({ seance, groupes }) => (
          <li key={seance.id} className="flex flex-col gap-2">
            <p className="text-sm text-ink-soft">
              {jourCourt(jourParis(seance.debut))} · {heureParis(seance.debut)} · {seance.matiere} {libelleType(seance.type)} · {groupes}
            </p>
            <ButtonLink href={`/dashboard/appel/${encodeURIComponent(seance.id)}`} className="w-fit">
              Faire l&apos;appel
            </ButtonLink>
          </li>
        ))}
      </ul>
      {vues.length > 5 && <p className="text-xs text-ink-muted">Et {vues.length - 5} de plus.</p>}
    </Card>
  );
}
