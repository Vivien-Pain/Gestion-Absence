import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/connexion/login-form";
import { Logo } from "@/components/layout/logo";

export const metadata: Metadata = { title: "Connexion administration" };

export default function ConnexionAdminPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-8">
      <Logo href="/admin/connexion" />
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">Administration</h1>
        <p className="text-ink-muted">Réservé à la scolarité. Entrez votre e-mail, on vous envoie un lien de connexion.</p>
      </div>
      <LoginForm espace="admin" />
      <div className="flex gap-3 rounded-xl bg-surface-sunken p-4">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-ink-muted" />
        <p className="text-sm leading-relaxed text-ink-soft">
          La session d&apos;administration dure 8 heures et reste séparée de l&apos;espace enseignant.
        </p>
      </div>
    </main>
  );
}
