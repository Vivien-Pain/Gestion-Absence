import { LogOut } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { deconnexionAction } from "@/server/actions";

interface AdminHeaderProps {
  /** E-mail de l'administrateur connecté */
  email: string;
}

export function AdminHeader({ email }: AdminHeaderProps) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Logo href="/admin" />
          <span className="hidden rounded-full bg-primary-deep px-2.5 py-1 text-xs font-semibold text-on-primary-deep sm:inline">
            Administration
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-3">
          <span className="hidden truncate text-sm text-ink-muted md:inline">{email}</span>
          <form action={deconnexionAction.bind(null, "admin")}>
            <button
              type="submit"
              aria-label="Se déconnecter de l'administration"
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
