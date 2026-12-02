"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { validerAppel, type ResultatAppel } from "@/server/absences";
import {
  demanderLienConnexion,
  definirCookieAppareil,
  fermerSession,
  ouvrirSessionAvecLien,
  enseignantConnecte,
} from "@/server/connexion";
import { maintenant } from "@/server/heure";
import { getSeance } from "@/server/planning";
import type { Marques } from "@/types";

/*
 * SERVER ACTIONS — seul moyen pour l'interface de modifier des données (pas d'API).
 * Tout ce qui vient du navigateur est typé unknown et revérifié ici.
 */

export type EtatDemandeConnexion =
  | { type: "initial" }
  | { type: "envoye"; message: string }
  | { type: "erreur"; message: string };

const CONFIRMATION_CONNEXION =
  "Si cette adresse est associée à un enseignant, un lien sera envoyé. En local, consultez la boîte Mailpit. Le lien expire après 15 minutes.";

export async function demanderLienConnexionAction(
  _etat: EtatDemandeConnexion,
  donnees: FormData,
): Promise<EtatDemandeConnexion> {
  const valeur = donnees.get("email");
  if (typeof valeur !== "string") {
    return { type: "erreur", message: "Saisissez une adresse e-mail valide." };
  }
  const email = valeur.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { type: "erreur", message: "Saisissez une adresse e-mail valide." };
  }

  const entetes = await headers();
  const adresseIp =
    entetes.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    entetes.get("x-real-ip")?.trim() ||
    "local";
  await demanderLienConnexion(email, adresseIp);
  return { type: "envoye", message: CONFIRMATION_CONNEXION };
}

export async function validerLienConnexionAction(jeton: unknown): Promise<void> {
  const appareil = await ouvrirSessionAvecLien(jeton);
  if (!appareil) {
    redirect("/connexion/validation?etat=invalide");
  }

  await definirCookieAppareil(appareil);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard");
}

export async function deconnexionAction(): Promise<void> {
  await fermerSession();
  redirect("/connexion");
}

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
