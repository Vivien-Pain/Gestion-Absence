import Link from "next/link";
import { Badge, ButtonLink, type BadgeTone } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { EtatSeance, Seance } from "@/lib/types";

const etats: Record<EtatSeance, { label: string; tone: BadgeTone; action?: string; actionVariant?: "primary" | "secondary" }> = {
  saisi: { label: "Saisi", tone: "success", action: "Modifier", actionVariant: "secondary" },
  "en-cours": { label: "En cours", tone: "primary", action: "Faire l'appel", actionVariant: "primary" },
  "non-saisi": { label: "Non saisi", tone: "warning", action: "Faire l'appel", actionVariant: "primary" },
  "a-venir": { label: "À venir", tone: "neutral" },
};

const cadres: Record<EtatSeance, string> = {
  saisi: "border border-line bg-surface",
  "en-cours": "border-2 border-primary bg-surface",
  "non-saisi": "border border-absent-line bg-surface",
  "a-venir": "border border-line bg-surface-muted",
};

interface SessionItemProps {
  seance: Seance;
  /** compact : colonne latérale ; full : liste « Mes cours » avec bouton d'action */
  variant?: "compact" | "full";
}

export function SessionItem({ seance, variant = "full" }: SessionItemProps) {
  const etat = etats[seance.etat];
  const href = `/appel/${seance.id}`;

  if (variant === "compact") {
    const contenu = (
      <>
        <span className="w-12 shrink-0 text-sm font-semibold tabular-nums">{seance.debut}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold">{seance.matiere}</span>
          <span className="text-xs text-ink-muted">
            {seance.groupe} · {seance.salle}
          </span>
        </span>
        <Badge tone={etat.tone}>{etat.label}</Badge>
      </>
    );
    const classes = cn("flex items-center gap-3 rounded-xl p-3", cadres[seance.etat]);

    return etat.action ? (
      <Link href={href} className={cn(classes, "hover:bg-surface-muted")}>
        {contenu}
      </Link>
    ) : (
      <div className={classes}>{contenu}</div>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-4 rounded-2xl p-4", cadres[seance.etat])}>
      <span className="flex w-14 shrink-0 flex-col tabular-nums">
        <span className="text-base font-semibold">{seance.debut}</span>
        <span className="text-xs text-ink-muted">{seance.fin}</span>
      </span>
      <span className="flex min-w-0 flex-1 basis-48 flex-col gap-0.5">
        <span className="font-semibold">
          {seance.code} {seance.matiere}
        </span>
        <span className="text-sm text-ink-muted">
          {seance.groupe} · Salle {seance.salle}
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
