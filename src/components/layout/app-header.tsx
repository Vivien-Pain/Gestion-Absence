import { jourCourt } from "@/lib/format";
import type { Intervenant } from "@/lib/types";
import { Logo } from "./logo";

interface AppHeaderProps {
  intervenant: Intervenant;
  jour: string;
}

export function AppHeader({ intervenant, jour }: AppHeaderProps) {
  const initiales = `${intervenant.prenom.charAt(0)}${intervenant.nom.charAt(0)}`;

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <Logo />
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-ink-muted sm:inline">
            {jourCourt(jour)} · {intervenant.prenom.charAt(0)}. {intervenant.nom}
          </span>
          <button
            type="button"
            aria-label="Mon compte"
            className="inline-flex size-11 items-center justify-center rounded-full border border-line bg-background text-sm font-semibold text-primary hover:bg-surface-muted"
          >
            {initiales}
          </button>
        </div>
      </div>
    </header>
  );
}
