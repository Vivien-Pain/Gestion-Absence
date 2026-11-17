"use server";

import { revalidatePath } from "next/cache";
import { validerAppel, type ResultatAppel } from "@/server/absences";
import { enseignantConnecte } from "@/server/enseignants";
import { maintenant } from "@/server/heure";
import { getSeance } from "@/server/planning";
import type { Marques } from "@/types";

/*
 * SERVER ACTIONS — seul moyen pour l'interface de modifier des données (pas d'API).
 * Tout ce qui vient du navigateur est typé unknown et revérifié ici.
 */

/** Les marques reçues : { [etudiantId]: "absent" | "retard" }, rien d'autre. */
function analyserMarques(valeur: unknown): Marques | null {
  if (typeof valeur !== "object" || valeur === null || Array.isArray(valeur)) return null;
  const marques: Marques = {};
  for (const [etudiantId, statut] of Object.entries(valeur)) {
    if (!etudiantId || (statut !== "absent" && statut !== "retard")) return null;
    marques[etudiantId] = statut;
  }
  return marques;
}

/** Enregistre l'appel complet d'une séance. Appelée par la feuille d'appel à chaque changement de statut. */
export async function enregistrerAppelAction(seanceId: unknown, marques: unknown, motif: unknown): Promise<ResultatAppel> {
  const marquesValides = analyserMarques(marques);
  if (typeof seanceId !== "string" || !seanceId || !marquesValides || (motif !== null && typeof motif !== "string")) {
    return { ok: false, erreur: "Données d'appel invalides.", statut: 400 };
  }

  const seance = await getSeance(seanceId);
  if (!seance) return { ok: false, erreur: "Séance introuvable.", statut: 404 };

  const resultat = await validerAppel(await enseignantConnecte(), seance, marquesValides, motif, await maintenant());
  if (resultat.ok) revalidatePath("/dashboard", "layout");
  return resultat;
}
