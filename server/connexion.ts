import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { compteParAppareil, consommerLienConnexion, enregistrerDemandeLienConnexion, revoquerAppareil } from "@/server/absences";
import { estAdmin, estEnseignantBloque } from "@/server/administration";
import { envoyerLienConnexion } from "@/server/courriels";
import { enseignantParEmail, enseignantParId } from "@/server/enseignants";
import type { Enseignant, EspaceConnexion } from "@/types";

/*
 * MODULE CONNEXION — lien magique puis appareil reconnu, pour deux espaces séparés :
 *   - enseignant : /connexion, cookie de 30 jours, compte = identifiant enseignant (« mora-frederic ») ;
 *   - admin      : /admin/connexion, cookie de 8 heures, compte = e-mail de l'administrateur.
 * Les deux espaces ont des cookies différents : être connecté côté enseignant ne donne jamais
 * accès à l'administration. Seules les empreintes SHA-256 des jetons sont stockées.
 */

const DUREE_LIEN_MS = 15 * 60 * 1000;
const JETON_BASE64URL = /^[A-Za-z0-9_-]{43}$/;

const ESPACES: Record<EspaceConnexion, { cookie: string; dureeMs: number; validation: string; connexion: string }> = {
  enseignant: {
    cookie: "__Host-presences-appareil",
    dureeMs: 30 * 24 * 60 * 60 * 1000,
    validation: "/connexion/validation",
    connexion: "/connexion",
  },
  admin: {
    cookie: "__Host-presences-admin",
    dureeMs: 8 * 60 * 60 * 1000,
    validation: "/admin/connexion/validation",
    connexion: "/admin/connexion",
  },
};

function empreinte(valeur: string): string {
  return createHash("sha256").update(valeur).digest("hex");
}

/** Compte à qui envoyer un lien pour cette adresse, ou null (adresse inconnue, enseignant bloqué, non admin). */
async function compteDeLAdresse(espace: EspaceConnexion, email: string): Promise<string | null> {
  if (espace === "admin") return (await estAdmin(email)) ? email : null;
  const enseignant = await enseignantParEmail(email);
  if (!enseignant || (await estEnseignantBloque(enseignant.id))) return null;
  return enseignant.id;
}

/**
 * Résultat d'une demande de lien. « limite » : trop de demandes pour cette adresse e-mail ou cette IP.
 * La limite s'applique à toutes les adresses, connues ou non : l'annoncer ne révèle pas qui a un compte.
 */
export type ResultatDemandeLien = "acceptee" | "limite";

/** Envoie un lien de connexion si l'adresse est autorisée. La réponse ne révèle jamais si elle l'est. */
export async function demanderLienConnexion(
  espace: EspaceConnexion,
  email: string,
  adresseIp: string,
): Promise<ResultatDemandeLien> {
  const adresse = email.trim().toLowerCase();
  const compteId = await compteDeLAdresse(espace, adresse);
  const jeton = compteId ? randomBytes(32).toString("base64url") : null;
  const maintenant = new Date();
  const autorisee = await enregistrerDemandeLienConnexion(
    espace,
    compteId,
    jeton ? empreinte(jeton) : null,
    empreinte(`email:${adresse}`),
    empreinte(`ip:${adresseIp}`),
    maintenant,
    new Date(maintenant.getTime() + DUREE_LIEN_MS),
  );

  if (!autorisee) return "limite";
  if (!compteId || !jeton) return "acceptee";

  const baseUrl = process.env.APP_BASE_URL ?? (process.env.NODE_ENV !== "production" ? "http://localhost:3000" : undefined);
  if (!baseUrl) throw new Error("APP_BASE_URL est obligatoire hors développement local.");

  const origine = new URL(baseUrl);
  if (process.env.NODE_ENV === "production" && origine.protocol !== "https:") {
    throw new Error("APP_BASE_URL doit utiliser HTTPS hors développement local.");
  }
  const lien = new URL(ESPACES[espace].validation, origine);
  lien.searchParams.set("jeton", jeton);
  try {
    await envoyerLienConnexion(adresse, lien.toString(), espace);
  } catch (erreur) {
    console.error(
      "Échec de l'envoi SMTP. Vérifiez que Mailpit est actif et que ses paramètres sont corrects.",
      erreur instanceof Error ? erreur.name : "Erreur inconnue",
    );
  }
  return "acceptee";
}

/** Consomme le lien et crée l'appareil reconnu. Renvoie le jeton d'appareil à poser en cookie, ou null. */
export async function ouvrirSessionAvecLien(espace: EspaceConnexion, jeton: unknown): Promise<string | null> {
  if (typeof jeton !== "string" || !JETON_BASE64URL.test(jeton)) return null;

  const maintenant = new Date();
  const appareil = randomBytes(32).toString("base64url");
  const compteId = await consommerLienConnexion(
    espace,
    empreinte(jeton),
    empreinte(appareil),
    maintenant,
    new Date(maintenant.getTime() + ESPACES[espace].dureeMs),
  );
  if (!compteId) return null;
  // Revérifié au moment du clic : l'accès a pu être retiré entre l'envoi et l'ouverture du lien.
  if (espace === "admin" ? !(await estAdmin(compteId)) : !(await enseignantParId(compteId)) || (await estEnseignantBloque(compteId))) {
    return null;
  }
  return appareil;
}

export async function definirCookieAppareil(espace: EspaceConnexion, jeton: string): Promise<void> {
  (await cookies()).set(ESPACES[espace].cookie, jeton, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: ESPACES[espace].dureeMs / 1000,
  });
}

/** Compte reconnu par le cookie de cet espace, ou redirection vers sa page de connexion. */
async function compteConnecte(espace: EspaceConnexion): Promise<string> {
  const jeton = (await cookies()).get(ESPACES[espace].cookie)?.value;
  if (!jeton || !JETON_BASE64URL.test(jeton)) redirect(ESPACES[espace].connexion);
  const compteId = await compteParAppareil(espace, empreinte(jeton), new Date());
  if (!compteId) redirect(ESPACES[espace].connexion);
  return compteId;
}

/** Enseignant connecté (espace enseignant). Un enseignant bloqué par l'administration est renvoyé à la connexion. */
export async function enseignantConnecte(): Promise<Enseignant> {
  const id = await compteConnecte("enseignant");
  const enseignant = await enseignantParId(id);
  if (!enseignant || (await estEnseignantBloque(id))) redirect(ESPACES.enseignant.connexion);
  return enseignant;
}

/** E-mail de l'administrateur connecté. Revérifié à chaque requête : un admin retiré perd l'accès aussitôt. */
export async function adminConnecte(): Promise<string> {
  const email = await compteConnecte("admin");
  if (!(await estAdmin(email))) redirect(ESPACES.admin.connexion);
  return email;
}

export async function fermerSession(espace: EspaceConnexion): Promise<void> {
  const cookieStore = await cookies();
  const jeton = cookieStore.get(ESPACES[espace].cookie)?.value;
  if (jeton && JETON_BASE64URL.test(jeton)) {
    await revoquerAppareil(empreinte(jeton), new Date());
  }
  cookieStore.delete(ESPACES[espace].cookie);
}
