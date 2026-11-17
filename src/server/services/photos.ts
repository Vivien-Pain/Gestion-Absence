import "server-only";
import { getAppel } from "@/server/repositories/appels";
import { getCheminPhoto, getEtudiantsDeSeance } from "@/server/repositories/etudiants";
import { getSeance } from "@/server/repositories/seances";
import { peutFaireAppel } from "@/server/services/appel";
import { lirePhoto } from "@/server/sources/trombinoscopes";
import type { Enseignant } from "@/types";

export type ResultatPhoto = { ok: true; contenu: Buffer; type: string } | { ok: false; statut: 403 | 404 };

/**
 * Photo d'un étudiant pour l'écran d'appel (règle 05) : seulement si l'enseignant
 * peut faire l'appel de la séance et que l'étudiant est sur la liste de cette séance.
 */
export async function photoEtudiant(
  enseignant: Enseignant,
  seanceId: string,
  etudiantId: string,
  maintenant: Date,
): Promise<ResultatPhoto> {
  const seance = await getSeance(seanceId);
  if (!seance) return { ok: false, statut: 404 };
  if (!peutFaireAppel(enseignant, seance, await getAppel(seance.id), maintenant)) return { ok: false, statut: 403 };

  const inscrit = (await getEtudiantsDeSeance(seance)).some((e) => e.id === etudiantId);
  const chemin = inscrit ? await getCheminPhoto(etudiantId) : undefined;
  if (!chemin) return { ok: false, statut: 404 };

  return { ok: true, ...(await lirePhoto(chemin)) };
}
