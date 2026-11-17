import { Badge, ButtonLink, CheckIcon, PencilIcon, Stat } from "@/components/ui";
import { horaire, nomComplet } from "@/lib/format";
import { getEtudiants, getProchaineSeance } from "@/lib/mock-data";
import type { Seance } from "@/lib/types";

interface RecapProps {
  seance: Seance;
  searchParams: Promise<{ absents?: string; retards?: string }>;
}

function ids(valeur?: string): Set<string> {
  return new Set((valeur ?? "").split(",").filter(Boolean));
}

/** Récapitulatif après validation (lit les absents/retards dans l'URL en attendant l'API). */
export async function Recap({ seance, searchParams }: RecapProps) {
  const params = await searchParams;
  const etudiants = getEtudiants(seance.id);
  const absents = ids(params.absents);
  const retards = ids(params.retards);
  const marques = etudiants.filter((e) => absents.has(e.id) || retards.has(e.id));
  const presents = etudiants.length - marques.length;
  const prochaine = getProchaineSeance(seance.id);

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <section className="flex min-w-0 flex-1 flex-col gap-6 rounded-2xl border border-line bg-surface p-5 md:p-8">
        <div className="flex items-center gap-4">
          <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
            <CheckIcon width={28} height={28} />
          </span>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold">Absences enregistrées</h1>
            <p className="text-sm text-ink-muted">
              {seance.code} {seance.matiere} · {seance.groupe} · {horaire(seance)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Stat value={presents} label={presents > 1 ? "présents" : "présent"} />
          <Stat value={absents.size} label={absents.size > 1 ? "absents" : "absent"} tone="absent" />
          <Stat value={retards.size} label={retards.size > 1 ? "retards" : "retard"} tone="retard" />
        </div>

        {marques.length > 0 ? (
          <ul className="flex flex-col">
            {marques.map((e) => (
              <li key={e.id} className="flex min-h-12 items-center justify-between gap-3 border-b border-line">
                <span className="font-medium">{nomComplet(e)}</span>
                {absents.has(e.id) ? <Badge tone="absent">Absent</Badge> : <Badge tone="retard">Retard</Badge>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">Tout le monde était présent.</p>
        )}

        <div className="flex flex-wrap gap-3">
          <ButtonLink href={`/appel/${seance.id}`} variant="secondary" size="lg">
            <PencilIcon />
            Modifier l&apos;appel
          </ButtonLink>
          <ButtonLink href="/cours" size="lg">
            Voir mes cours
          </ButtonLink>
        </div>
      </section>

      <aside className="flex flex-col gap-4 lg:w-80">
        {prochaine && (
          <div className="flex flex-col gap-1 rounded-2xl bg-surface-sunken p-5">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Prochain cours</span>
            <span className="font-semibold">
              {prochaine.debut} · {prochaine.code} {prochaine.matiere}
            </span>
            <span className="text-sm text-ink-soft">
              {prochaine.groupe} · Salle {prochaine.salle}
            </span>
          </div>
        )}
        <p className="text-sm text-ink-muted">
          Modification libre jusqu&apos;à ce soir 23:59. Ensuite, un motif sera demandé.
        </p>
      </aside>
    </div>
  );
}
