import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { jourCourt } from "@/lib/format";

interface DayNavProps {
  jour: string;
  aujourdhui: string;
  jourPrecedent: string | null;
  jourSuivant: string | null;
}

const fleche = "inline-flex size-10 items-center justify-center rounded-lg hover:bg-neutral-soft";

/** Navigation entre les jours où l'enseignant a cours (liens ?jour=AAAA-MM-JJ). */
export function DayNav({ jour, aujourdhui, jourPrecedent, jourSuivant }: DayNavProps) {
  const label = jour === aujourdhui ? `Aujourd'hui · ${jourCourt(jour).toLowerCase()}` : jourCourt(jour);

  return (
    <nav aria-label="Changer de jour" className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
      {jourPrecedent ? (
        <Link href={`/dashboard/cours?jour=${jourPrecedent}`} aria-label="Jour de cours précédent" className={fleche}>
          <ChevronLeft className="size-5" />
        </Link>
      ) : (
        <span className={cn(fleche, "opacity-40")} aria-hidden="true">
          <ChevronLeft className="size-5" />
        </span>
      )}
      <span className="min-w-48 text-center text-sm font-semibold">{label}</span>
      {jourSuivant ? (
        <Link href={`/dashboard/cours?jour=${jourSuivant}`} aria-label="Jour de cours suivant" className={fleche}>
          <ChevronRight className="size-5" />
        </Link>
      ) : (
        <span className={cn(fleche, "opacity-40")} aria-hidden="true">
          <ChevronRight className="size-5" />
        </span>
      )}
    </nav>
  );
}
