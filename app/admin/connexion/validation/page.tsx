import type { Metadata } from "next";
import { Suspense } from "react";
import { ValidationLien } from "@/components/connexion/validation-lien";

export const metadata: Metadata = { title: "Valider la connexion administration", referrer: "no-referrer" };

async function ValidationConnexionAdmin({
  searchParams,
}: Pick<PageProps<"/admin/connexion/validation">, "searchParams">) {
  const params = await searchParams;
  const jeton = typeof params.jeton === "string" && params.etat !== "invalide" ? params.jeton : null;
  return <ValidationLien espace="admin" jeton={jeton} />;
}

export default function ValidationConnexionAdminPage({ searchParams }: PageProps<"/admin/connexion/validation">) {
  return (
    <Suspense fallback={<main className="p-6 text-ink-muted">Vérification du lien…</main>}>
      <ValidationConnexionAdmin searchParams={searchParams} />
    </Suspense>
  );
}
