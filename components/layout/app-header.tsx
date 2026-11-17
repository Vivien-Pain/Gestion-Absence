import { initiales, jourCourt } from "@/lib/format";
import type { Enseignant } from "@/types";
import { Logo } from "./logo";

interface AppHeaderProps {
  enseignant: Enseignant;
  jour: string;
}

export function AppHeader({ enseignant, jour }: AppHeaderProps) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <Logo />
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-ink-muted sm:inline">
            {jourCourt(jour)} · {enseignant.libellePlanning}
          </span>
          <button
            type="button"
            aria-label={`Compte de ${enseignant.prenom} ${enseignant.nom}`}
            className="inline-flex size-11 items-center justify-center rounded-full border border-line bg-background text-sm font-semibold text-primary hover:bg-surface-muted"
          >
            {initiales(enseignant)}
          </button>
        </div>
      </div>
    </header>
  );
}
