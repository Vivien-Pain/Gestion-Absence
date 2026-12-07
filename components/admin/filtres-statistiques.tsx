import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { FiltreJustification } from "@/server/administration";

interface FiltresStatistiquesProps {
  annee: string;
  semestre: string | null;
  justification: FiltreJustification;
  annees: string[];
}

interface Choix {
  annee: string;
  semestre: string | null;
  justification: FiltreJustification;
}

/** Les six semestres du BUT, toujours proposés (même sans absence enregistrée). */
const SEMESTRES = ["S1", "S2", "S3", "S4", "S5", "S6"];

const JUSTIFICATIONS: { valeur: FiltreJustification; libelle: string }[] = [
  { valeur: "toutes", libelle: "Toutes" },
  { valeur: "justifiees", libelle: "Justifiées" },
  { valeur: "non_justifiees", libelle: "Non justifiées" },
];

function lien(choix: Choix): string {
  const params = new URLSearchParams({ annee: choix.annee });
  if (choix.semestre) params.set("semestre", choix.semestre);
  if (choix.justification !== "toutes") params.set("justification", choix.justification);
  return `/admin/statistiques?${params.toString()}`;
}

function Puce({ href, actif, children }: { href: string; actif: boolean; children: string }) {
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      className={cn(
        "inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium",
        actif ? "border-primary bg-primary text-white" : "border-line bg-surface text-ink-soft hover:bg-surface-muted",
      )}
    >
      {children}
    </Link>
  );
}

function Groupe({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{titre}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/** Filtres en liens : l'URL garde la sélection (partageable, bouton retour du navigateur). */
export function FiltresStatistiques({ annee, semestre, justification, annees }: FiltresStatistiquesProps) {
  const choix: Choix = { annee, semestre, justification };
  return (
    <nav aria-label="Filtres des statistiques" className="flex flex-col gap-4 lg:flex-row lg:flex-wrap lg:gap-8">
      <Groupe titre="Année universitaire">
        {annees.map((a) => (
          <Puce key={a} href={lien({ ...choix, annee: a })} actif={a === annee}>
            {a}
          </Puce>
        ))}
      </Groupe>
      <Groupe titre="Semestre">
        <Puce href={lien({ ...choix, semestre: null })} actif={semestre === null}>
          Tous
        </Puce>
        {SEMESTRES.map((s) => (
          <Puce key={s} href={lien({ ...choix, semestre: s })} actif={s === semestre}>
            {s}
          </Puce>
        ))}
      </Groupe>
      <Groupe titre="Justification">
        {JUSTIFICATIONS.map((j) => (
          <Puce key={j.valeur} href={lien({ ...choix, justification: j.valeur })} actif={j.valeur === justification}>
            {j.libelle}
          </Puce>
        ))}
      </Groupe>
    </nav>
  );
}
