import { initiales, jourCourt } from "@/lib/format";
import { deconnexionAction } from "@/server/actions";
import type { Enseignant } from "@/types";
import { LogOut } from "lucide-react";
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
          <span
            aria-label={`Compte de ${enseignant.prenom} ${enseignant.nom}`}
            className="inline-flex size-11 items-center justify-center rounded-full border border-line bg-background text-sm font-semibold text-primary"
          >
            {initiales(enseignant)}
          </span>
          <form action={deconnexionAction.bind(null, "enseignant")}>
            <button
              type="submit"
              aria-label="Se déconnecter"
              className="inline-flex size-11 items-center justify-center rounded-xl text-primary hover:bg-surface-muted"
            >
              <LogOut className="size-5" />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
