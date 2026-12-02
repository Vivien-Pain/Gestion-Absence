import type { Metadata } from "next";
import { Suspense } from "react";
import { Button, ButtonLink } from "@/components/ui";
import { validerLienConnexionAction } from "@/server/actions";

export const metadata: Metadata = { title: "Valider la connexion", referrer: "no-referrer" };

async function ValidationConnexion({
  searchParams,
}: Pick<PageProps<"/connexion/validation">, "searchParams">) {
  const params = await searchParams;
  const jeton = typeof params.jeton === "string" ? params.jeton : null;
  const lienInvalide = params.etat === "invalide" || !jeton;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-4 py-8">
      <h1 className="text-2xl font-bold">Connexion à Présences</h1>
      {lienInvalide ? (
        <>
          <p className="text-ink-soft">Ce lien est invalide, expiré ou déjà utilisé. Demandez-en un nouveau.</p>
          <ButtonLink href="/connexion" className="w-fit">
            Demander un nouveau lien
          </ButtonLink>
        </>
      ) : (
        <>
          <p className="text-ink-soft">
            Le lien est à usage unique et valable 15 minutes. Confirmez pour reconnaître cet appareil pendant 30 jours.
          </p>
          <form action={validerLienConnexionAction.bind(null, jeton)}>
            <Button type="submit" size="lg">
              Confirmer ma connexion
            </Button>
          </form>
        </>
      )}
    </main>
  );
}

export default function ValidationConnexionPage({
  searchParams,
}: PageProps<"/connexion/validation">) {
  return (
    <Suspense fallback={<main className="p-6 text-ink-muted">Vérification du lien…</main>}>
      <ValidationConnexion searchParams={searchParams} />
    </Suspense>
  );
}
