import { Button, ButtonLink } from "@/components/ui";
import { validerLienConnexionAction } from "@/server/actions";
import type { EspaceConnexion } from "@/types";

interface ValidationLienProps {
  espace: EspaceConnexion;
  /** Jeton lu dans l'URL, null s'il manque ou si le lien a été refusé */
  jeton: string | null;
}

const TEXTES: Record<EspaceConnexion, { titre: string; duree: string; connexion: string }> = {
  enseignant: { titre: "Connexion à Présences", duree: "pendant 30 jours", connexion: "/connexion" },
  admin: { titre: "Connexion à l'administration", duree: "pendant 8 heures", connexion: "/admin/connexion" },
};

/** Confirmation d'un lien magique : un clic explicite évite qu'un aperçu de lien (messagerie) le consomme. */
export function ValidationLien({ espace, jeton }: ValidationLienProps) {
  const textes = TEXTES[espace];
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-4 py-8">
      <h1 className="text-2xl font-bold">{textes.titre}</h1>
      {jeton ? (
        <>
          <p className="text-ink-soft">
            Le lien est à usage unique et valable 15 minutes. Confirmez pour reconnaître cet appareil {textes.duree}.
          </p>
          <form action={validerLienConnexionAction.bind(null, espace, jeton)}>
            <Button type="submit" size="lg">
              Confirmer ma connexion
            </Button>
          </form>
        </>
      ) : (
        <>
          <p className="text-ink-soft">Ce lien est invalide, expiré ou déjà utilisé. Demandez-en un nouveau.</p>
          <ButtonLink href={textes.connexion} className="w-fit">
            Demander un nouveau lien
          </ButtonLink>
        </>
      )}
    </main>
  );
}
