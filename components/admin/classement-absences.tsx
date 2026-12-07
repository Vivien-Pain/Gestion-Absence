import type { Repartition } from "@/server/administration";
import { Card } from "@/components/ui";
import { BarreRepartition } from "./barre-repartition";

export interface LigneClassement {
  cle: string;
  libelle: string;
  /** Précision affichée sous le libellé (groupe, nombre de cours…) */
  detail: string;
  repartition: Repartition;
}

interface ClassementAbsencesProps {
  titre: string;
  description: string;
  lignes: LigneClassement[];
}

function pluriel(n: number, mot: string): string {
  return `${n} ${mot}${n > 1 ? "s" : ""}`;
}

/**
 * Classement en barres horizontales : une ligne par étudiant ou par ressource, triée du plus absent au moins absent.
 * Chaque ligne garde ses chiffres en texte : la couleur n'est jamais la seule information.
 */
export function ClassementAbsences({ titre, description, lignes }: ClassementAbsencesProps) {
  const max = lignes[0]?.repartition.total ?? 0;
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-bold">{titre}</h2>
        <p className="text-sm text-ink-muted">{description}</p>
      </div>
      {lignes.length === 0 ? (
        <p className="rounded-xl bg-surface-muted p-4 text-sm text-ink-muted">Aucune absence sur cette période.</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {lignes.map((l, i) => (
            <li key={l.cle} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <div className="flex min-w-0 items-baseline gap-2">
                  <span className="w-5 shrink-0 text-sm tabular-nums text-ink-muted">{i + 1}</span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{l.libelle}</p>
                    <p className="text-xs text-ink-muted">{l.detail}</p>
                  </div>
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums">{pluriel(l.repartition.total, "absence")}</span>
              </div>
              <div className="pl-7">
                <BarreRepartition repartition={l.repartition} max={max} />
                <p className="mt-1 text-xs tabular-nums text-ink-muted">
                  {l.repartition.justifiee} justifiée{l.repartition.justifiee > 1 ? "s" : ""} · {l.repartition.enAttente} en attente ·{" "}
                  {l.repartition.nonJustifiee} non justifiée{l.repartition.nonJustifiee > 1 ? "s" : ""}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
