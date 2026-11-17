import type { Metadata } from "next";
import { LoginForm } from "@/components/connexion/login-form";
import { Logo } from "@/components/layout/logo";
import { InfoIcon } from "@/components/ui";

export const metadata: Metadata = { title: "Connexion" };

const etapes = ["Recevez un lien par e-mail", "Cet appareil est reconnu", "Plus aucun identifiant à taper"];

export default function ConnexionPage() {
  return (
    <main className="flex flex-1 md:items-center md:justify-center md:p-6">
      <div className="flex flex-1 flex-col overflow-hidden bg-surface md:max-w-5xl md:flex-row md:rounded-3xl md:border md:border-line">
        <section className="flex flex-col gap-8 bg-primary-deep p-6 text-on-primary-deep md:flex-1 md:p-12">
          <Logo variant="dark" href="/connexion" />
          <div className="flex flex-col gap-3">
            <h1 className="text-3xl font-bold leading-tight">L&apos;appel en moins de 30 secondes.</h1>
            <p className="leading-relaxed text-on-primary-deep-muted">
              Votre cours est retrouvé dans le planning, tous les étudiants sont présents par défaut : vous ne
              marquez que les absents.
            </p>
          </div>
          <ol className="hidden flex-col gap-2 text-sm text-on-primary-deep-muted md:mt-auto md:flex">
            {etapes.map((etape, i) => (
              <li key={etape}>
                {i + 1} · {etape}
              </li>
            ))}
          </ol>
        </section>

        <section className="flex flex-col justify-center gap-6 p-6 md:flex-1 md:p-12">
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-bold">Première connexion</h2>
            <p className="text-ink-muted">Entrez votre e-mail, on vous envoie un lien de connexion.</p>
          </div>
          <LoginForm />
          <div className="flex gap-3 rounded-xl bg-background p-4">
            <InfoIcon className="mt-0.5 shrink-0 text-ink-muted" />
            <p className="text-sm leading-relaxed text-ink-soft">
              Vacataire ? Utilisez l&apos;e-mail donné au secrétariat, pas besoin de compte universitaire.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
