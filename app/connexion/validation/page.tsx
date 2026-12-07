import type { Metadata } from "next";
import { Suspense } from "react";
import { ValidationLien } from "@/components/connexion/validation-lien";

export const metadata: Metadata = { title: "Valider la connexion", referrer: "no-referrer" };

async function ValidationConnexion({ searchParams }: Pick<PageProps<"/connexion/validation">, "searchParams">) {
  const params = await searchParams;
  const jeton = typeof params.jeton === "string" && params.etat !== "invalide" ? params.jeton : null;
  return <ValidationLien espace="enseignant" jeton={jeton} />;
}

export default function ValidationConnexionPage({ searchParams }: PageProps<"/connexion/validation">) {
  return (
    <Suspense fallback={<main className="p-6 text-ink-muted">Vérification du lien…</main>}>
      <ValidationConnexion searchParams={searchParams} />
    </Suspense>
  );
}
