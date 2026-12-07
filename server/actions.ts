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
import type { EspaceConnexion, Marques } from "@/types";

/*
 * SERVER ACTIONS — seul moyen pour l'interface de modifier des données (pas d'API).
 * Tout ce qui vient du navigateur est typé unknown et revérifié ici.
 */

export type EtatDemandeConnexion =
  | { type: "initial" }
  | { type: "envoye"; message: string }
  | { type: "erreur"; message: string };

/** Pages de chaque espace (enseignant ou administration) après une action de connexion. */
const PAGES_ESPACE: Record<EspaceConnexion, { connexion: string; accueil: string; confirmation: string }> = {
  enseignant: {
    connexion: "/connexion",
    accueil: "/dashboard",
    confirmation:
      "Si cette adresse est associée à un enseignant, un lien sera envoyé. En local, consultez la boîte Mailpit. Le lien expire après 15 minutes.",
  },
  admin: {
    connexion: "/admin/connexion",
    accueil: "/admin",
    confirmation:
      "Si cette adresse est celle d'un administrateur, un lien sera envoyé. En local, consultez la boîte Mailpit. Le lien expire après 15 minutes.",
  },
};

/** Limites de server/absences.ts : 5 demandes par adresse e-mail et 20 par adresse IP, sur une heure glissante. */
const TROP_DE_DEMANDES =
  "Trop de demandes de lien en peu de temps. Patientez une heure avant de réessayer, ou utilisez le dernier lien reçu s'il a moins de 15 minutes.";

function analyserEspace(valeur: unknown): EspaceConnexion {
  return valeur === "admin" ? "admin" : "enseignant";
}

/** Formulaire de connexion. `espace` est lié côté formulaire (bind) : il est revérifié ici. */
export async function demanderLienConnexionAction(
  espace: unknown,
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
  const espaceVerifie = analyserEspace(espace);
  if ((await demanderLienConnexion(espaceVerifie, email, adresseIp)) === "limite") {
    return { type: "erreur", message: TROP_DE_DEMANDES };
  }
  return { type: "envoye", message: PAGES_ESPACE[espaceVerifie].confirmation };
}

export async function validerLienConnexionAction(espace: unknown, jeton: unknown): Promise<void> {
  const espaceVerifie = analyserEspace(espace);
  const pages = PAGES_ESPACE[espaceVerifie];
  const appareil = await ouvrirSessionAvecLien(espaceVerifie, jeton);
  if (!appareil) {
    redirect(`${pages.connexion}/validation?etat=invalide`);
  }

  await definirCookieAppareil(espaceVerifie, appareil);
  revalidatePath(pages.accueil, "layout");
  redirect(pages.accueil);
}

export async function deconnexionAction(espace: unknown): Promise<void> {
  const espaceVerifie = analyserEspace(espace);
  await fermerSession(espaceVerifie);
  redirect(PAGES_ESPACE[espaceVerifie].connexion);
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
