import { Avatar, ToggleButton } from "@/components/ui";
import { cn } from "@/lib/cn";
import { initiales, nomComplet } from "@/lib/format";
import type { Etudiant, Statut } from "@/lib/types";

const fonds: Record<Statut, string> = {
  present: "border-line bg-surface",
  absent: "border-absent-line bg-absent-soft",
  retard: "border-retard-line bg-retard-soft",
};

interface StudentRowProps {
  etudiant: Etudiant;
  statut: Statut;
  onChange: (statut: Exclude<Statut, "present">) => void;
}

export function StudentRow({ etudiant, statut, onChange }: StudentRowProps) {
  const nom = nomComplet(etudiant);

  return (
    <li className={cn("flex min-h-16 items-center gap-2 rounded-xl border py-2 pl-3 pr-2 transition-colors", fonds[statut])}>
      <Avatar initiales={initiales(etudiant)} statut={statut} />
      <span className="min-w-0 flex-1 text-sm font-medium leading-snug">{nom}</span>
      <ToggleButton tone="absent" pressed={statut === "absent"} aria-label={`${nom} absent`} onClick={() => onChange("absent")}>
        Absent
      </ToggleButton>
      <ToggleButton tone="retard" pressed={statut === "retard"} aria-label={`${nom} en retard`} onClick={() => onChange("retard")}>
        Retard
      </ToggleButton>
    </li>
  );
}
