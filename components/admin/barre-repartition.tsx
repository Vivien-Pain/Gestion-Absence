import type { Repartition } from "@/server/administration";

interface BarreRepartitionProps {
  repartition: Repartition;
  /** Total de la plus longue barre du classement : toutes les barres partagent la même échelle */
  max: number;
}

const SEGMENTS = [
  { cle: "justifiee", libelle: "Justifiées", couleur: "fill-graphe-justifiee" },
  { cle: "enAttente", libelle: "En attente", couleur: "fill-graphe-en-attente" },
  { cle: "nonJustifiee", libelle: "Non justifiées", couleur: "fill-graphe-non-justifiee" },
] as const;

/**
 * Barre horizontale empilée (justifiées, en attente, non justifiées), dessinée en SVG :
 * la longueur vient des attributs x/width, sans style en ligne ni valeur arbitraire.
 * Un trait de la couleur du fond sépare les segments ; chaque segment a une info-bulle.
 */
export function BarreRepartition({ repartition, max }: BarreRepartitionProps) {
  // Position de départ de chaque segment : somme des segments précédents.
  const segments = SEGMENTS.map((s, i) => ({
    ...s,
    largeur: repartition[s.cle],
    x: SEGMENTS.slice(0, i).reduce((somme, p) => somme + repartition[p.cle], 0),
  })).filter((s) => s.largeur > 0);
  return (
    <svg
      viewBox={`0 0 ${Math.max(max, 1)} 1`}
      preserveAspectRatio="none"
      role="img"
      aria-label={SEGMENTS.map((s) => `${s.libelle} : ${repartition[s.cle]}`).join(", ")}
      className="h-3 w-full overflow-visible rounded-sm bg-surface-sunken"
    >
      {segments.map((s) => (
        <rect
          key={s.cle}
          x={s.x}
          y={0}
          width={s.largeur}
          height={1}
          className={`${s.couleur} stroke-surface`}
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        >
          <title>{`${s.libelle} : ${s.largeur}`}</title>
        </rect>
      ))}
    </svg>
  );
}
