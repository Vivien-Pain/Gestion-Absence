import { cn } from "@/lib/cn";

const ENTREES = [
  { libelle: "Justifiées", couleur: "bg-graphe-justifiee" },
  { libelle: "En attente de justification", couleur: "bg-graphe-en-attente" },
  { libelle: "Non justifiées", couleur: "bg-graphe-non-justifiee" },
];

/** Légende commune aux barres des classements (couleurs = état de justification). */
export function LegendeRepartition() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-soft" aria-label="Légende des barres">
      {ENTREES.map((e) => (
        <li key={e.libelle} className="inline-flex items-center gap-2">
          <span aria-hidden="true" className={cn("size-3 rounded-sm", e.couleur)} />
          {e.libelle}
        </li>
      ))}
    </ul>
  );
}
