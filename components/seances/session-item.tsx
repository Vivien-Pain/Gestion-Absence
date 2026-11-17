import Link from "next/link";
import { Badge, ButtonLink, type BadgeTone } from "@/components/ui";
import { cn } from "@/lib/cn";
import { heureParis, libelleType } from "@/lib/format";
import type { EtatSeance, SeanceVue } from "@/types";

const etats: Record<EtatSeance, { label: string; tone: BadgeTone; action?: string; actionVariant?: "primary" | "secondary" }> = {
  saisi: { label: "Saisi", tone: "success", action: "Modifier", actionVariant: "secondary" },
  "en-cours": { label: "En cours", tone: "primary", action: "Faire l'appel", actionVariant: "primary" },
  "non-saisi": { label: "Non saisi", tone: "warning", action: "Faire l'appel", actionVariant: "primary" },
  "a-venir": { label: "À venir", tone: "neutral" },
  annule: { label: "Annulé", tone: "neutral" },
  "sans-appel": { label: "Sans appel", tone: "neutral" },
};

const cadres: Record<EtatSeance, string> = {
  saisi: "border border-line bg-surface",
  "en-cours": "border-2 border-primary bg-surface",
  "non-saisi": "border border-absent-line bg-surface",
  "a-venir": "border border-line bg-surface-muted",
  annule: "border border-line bg-surface-muted opacity-60",
  "sans-appel": "border border-line bg-surface-muted",
};

interface SessionItemProps {
  vue: SeanceVue;
  /** compact : colonne latérale ; full : liste « Mes cours » avec bouton d'action */
  variant?: "compact" | "full";
}

export function SessionItem({ vue, variant = "full" }: SessionItemProps) {
  const { seance, etat: code, groupes } = vue;
  const etat = etats[code];
  const href = `/dashboard/appel/${encodeURIComponent(seance.id)}`;

  if (variant === "compact") {
    const contenu = (
      <>
        <span className="w-12 shrink-0 text-sm font-semibold tabular-nums">{heureParis(seance.debut)}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold">
            {seance.matiere} · {libelleType(seance.type)}
          </span>
          <span className="truncate text-xs text-ink-muted">
            {groupes}
            {seance.salle && ` · ${seance.salle}`}
          </span>
        </span>
        <Badge tone={etat.tone}>{etat.label}</Badge>
      </>
    );
    const classes = cn("flex items-center gap-3 rounded-xl p-3", cadres[code]);

    return etat.action ? (
      <Link href={href} className={cn(classes, "hover:bg-surface-muted")}>
        {contenu}
      </Link>
    ) : (
      <div className={classes}>{contenu}</div>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-4 rounded-2xl p-4", cadres[code])}>
      <span className="flex w-14 shrink-0 flex-col tabular-nums">
        <span className="text-base font-semibold">{heureParis(seance.debut)}</span>
        <span className="text-xs text-ink-muted">{heureParis(seance.fin)}</span>
      </span>
      <span className="flex min-w-0 flex-1 basis-48 flex-col gap-0.5">
        <span className="font-semibold">
          {seance.matiere} · {libelleType(seance.type)}
          {seance.evaluation && <span className="font-normal text-ink-muted"> · évaluation</span>}
        </span>
        <span className="text-sm text-ink-muted">
          {groupes}
          {seance.salle && ` · Salle ${seance.salle}`}
          {seance.options.length > 0 && ` · option ${seance.options.join(", ")}`}
        </span>
      </span>
      <Badge tone={etat.tone}>{etat.label}</Badge>
      {etat.action && (
        <ButtonLink href={href} variant={etat.actionVariant} className="w-full sm:w-36">
          {etat.action}
        </ButtonLink>
      )}
    </div>
  );
}
