"use server";

import { revalidatePath } from "next/cache";
import type { Marques } from "@/types";
import { validerAppel, type ResultatAppel } from "@/server/services/appel";
import { enseignantConnecte, maintenant } from "@/server/services/contexte";

/** Server Action appelée par la feuille d'appel. Les données reçues sont revérifiées côté serveur. */
export async function enregistrerAppelAction(seanceId: unknown, marques: unknown, motif: unknown): Promise<ResultatAppel> {
  if (typeof seanceId !== "string" || seanceId.length === 0) return { ok: false, erreur: "Séance invalide." };
  if (typeof marques !== "object" || marques === null || Array.isArray(marques)) return { ok: false, erreur: "Données invalides." };
  if (motif !== null && typeof motif !== "string") return { ok: false, erreur: "Motif invalide." };

  const resultat = await validerAppel(await enseignantConnecte(), seanceId, marques as Marques, motif, await maintenant());
  if (resultat.ok) revalidatePath("/", "layout");
  return resultat;
}
