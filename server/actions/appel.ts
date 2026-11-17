"use server";

import { revalidatePath } from "next/cache";
import { validerAppel, type ResultatAppel } from "@/server/services/appel";
import { enseignantConnecte, maintenant } from "@/server/services/contexte";
import type { Marques } from "@/types";

/** Les marques reçues du client : { [etudiantId]: "absent" | "retard" }, rien d'autre. */
function analyserMarques(valeur: unknown): Marques | null {
  if (typeof valeur !== "object" || valeur === null || Array.isArray(valeur)) return null;
  const marques: Marques = {};
  for (const [etudiantId, statut] of Object.entries(valeur)) {
    if (!etudiantId || (statut !== "absent" && statut !== "retard")) return null;
    marques[etudiantId] = statut;
  }
  return marques;
}

/**
 * Enregistre l'appel complet d'une séance (idempotent). Appelée par la feuille d'appel
 * à chaque changement de statut ; tout est revérifié côté serveur.
 */
export async function enregistrerAppelAction(seanceId: unknown, marques: unknown, motif: unknown): Promise<ResultatAppel> {
  const marquesValides = analyserMarques(marques);
  if (typeof seanceId !== "string" || !seanceId || !marquesValides || (motif !== null && typeof motif !== "string")) {
    return { ok: false, erreur: "Données d'appel invalides.", statut: 400 };
  }

  const resultat = await validerAppel(await enseignantConnecte(), seanceId, marquesValides, motif, await maintenant());
  if (resultat.ok) revalidatePath("/dashboard", "layout");
  return resultat;
}
