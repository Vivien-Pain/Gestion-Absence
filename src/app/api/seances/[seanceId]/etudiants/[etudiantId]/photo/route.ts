import type { NextRequest } from "next/server";
import { enseignantConnecte, maintenant } from "@/server/services/contexte";
import { photoEtudiant } from "@/server/services/photos";

/** Photo du trombinoscope, réservée à l'enseignant qui fait l'appel de la séance (règle 05). */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/seances/[seanceId]/etudiants/[etudiantId]/photo">) {
  const { seanceId, etudiantId } = await ctx.params;
  const [enseignant, instant] = await Promise.all([enseignantConnecte(), maintenant()]);
  const resultat = await photoEtudiant(enseignant, decodeURIComponent(seanceId), decodeURIComponent(etudiantId), instant);

  if (!resultat.ok) return new Response(null, { status: resultat.statut });
  return new Response(new Uint8Array(resultat.contenu), {
    headers: {
      "Content-Type": resultat.type,
      // Jamais en cache partagé (proxy, CDN) : donnée personnelle.
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
