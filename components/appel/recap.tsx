import { Check, Pencil } from "lucide-react";
import { Badge, ButtonLink, Stat } from "@/components/ui";
import { heureParis, horaire, libelleType, nomComplet } from "@/lib/format";
import type { DonneesRecap } from "@/server/ecrans";

/** Récapitulatif après validation d'un appel. */
export function Recap({ vue, absents, retards, total, prochaine }: DonneesRecap) {
  const { seance, groupes } = vue;
  const presents = total - absents.length - retards.length;
  const marques = [
    ...absents.map((e) => ({ etudiant: e, statut: "absent" as const })),
    ...retards.map((e) => ({ etudiant: e, statut: "retard" as const })),
  ].sort((a, b) => a.etudiant.nom.localeCompare(b.etudiant.nom, "fr"));

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <section className="flex min-w-0 flex-1 flex-col gap-6 rounded-2xl border border-line bg-surface p-5 md:p-8">
        <div className="flex items-center gap-4">
          <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
            <Check className="size-7" />
          </span>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold">Appel enregistré</h1>
            <p className="text-sm text-ink-muted">
              {seance.matiere} · {libelleType(seance.type)} · {groupes} · {horaire(seance)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Stat value={presents} label={presents > 1 ? "présents" : "présent"} />
          <Stat value={absents.length} label={absents.length > 1 ? "absents" : "absent"} tone="absent" />
          <Stat value={retards.length} label={retards.length > 1 ? "retards" : "retard"} tone="retard" />
        </div>

        {marques.length > 0 ? (
          <ul className="flex flex-col">
            {marques.map(({ etudiant, statut }) => (
              <li key={etudiant.id} className="flex min-h-12 items-center justify-between gap-3 border-b border-line">
                <span className="font-medium">{nomComplet(etudiant)}</span>
                {statut === "absent" ? <Badge tone="absent">Absent</Badge> : <Badge tone="retard">Retard</Badge>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">Tout le monde était présent.</p>
        )}

        <div className="flex flex-wrap gap-3">
          <ButtonLink href={`/dashboard/appel/${encodeURIComponent(seance.id)}`} variant="secondary" size="lg">
            <Pencil className="size-5" />
            Modifier l&apos;appel
          </ButtonLink>
          <ButtonLink href="/dashboard/cours" size="lg">
            Voir mes cours
          </ButtonLink>
        </div>
      </section>

      <aside className="flex flex-col gap-4 lg:w-80">
        {prochaine && (
          <div className="flex flex-col gap-1 rounded-2xl bg-surface-sunken p-5">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Prochain cours</span>
            <span className="font-semibold">
              {heureParis(prochaine.seance.debut)} · {prochaine.seance.matiere} · {libelleType(prochaine.seance.type)}
            </span>
            <span className="text-sm text-ink-soft">
              {prochaine.groupes}
              {prochaine.seance.salle && ` · Salle ${prochaine.seance.salle}`}
            </span>
          </div>
        )}
        <p className="text-sm text-ink-muted">
          Modification libre jusqu&apos;à 23:59 le jour du cours. Ensuite, un motif est demandé.
        </p>
      </aside>
    </div>
  );
}
