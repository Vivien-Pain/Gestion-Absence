import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  consommerLienConnexion,
  enseignantIdParAppareil,
  enregistrerDemandeLienConnexion,
  revoquerAppareil,
} from "@/server/absences";
import { envoyerLienConnexion } from "@/server/courriels";
import { enseignantParEmail, enseignantParId } from "@/server/enseignants";
import type { Enseignant } from "@/types";

const NOM_COOKIE_APPAREIL = "__Host-presences-appareil";
const DUREE_LIEN_MS = 15 * 60 * 1000;
const DUREE_APPAREIL_MS = 30 * 24 * 60 * 60 * 1000;
const JETON_BASE64URL = /^[A-Za-z0-9_-]{43}$/;

function empreinte(valeur: string): string {
  return createHash("sha256").update(valeur).digest("hex");
}

export async function demanderLienConnexion(email: string, adresseIp: string): Promise<void> {
  const adresse = email.trim().toLowerCase();
  const enseignant = await enseignantParEmail(adresse);
  const jeton = enseignant ? randomBytes(32).toString("base64url") : null;
  const maintenant = new Date();
  const autorisee = await enregistrerDemandeLienConnexion(
    enseignant?.id ?? null,
    jeton ? empreinte(jeton) : null,
    empreinte(`email:${adresse}`),
    empreinte(`ip:${adresseIp}`),
    maintenant,
    new Date(maintenant.getTime() + DUREE_LIEN_MS),
  );

  if (!autorisee || !enseignant || !jeton) return;

  const baseUrl = process.env.APP_BASE_URL ?? (process.env.NODE_ENV !== "production" ? "http://localhost:3000" : undefined);
  if (!baseUrl) throw new Error("APP_BASE_URL est obligatoire hors développement local.");

  const origine = new URL(baseUrl);
  if (process.env.NODE_ENV === "production" && origine.protocol !== "https:") {
    throw new Error("APP_BASE_URL doit utiliser HTTPS hors développement local.");
  }
  const lien = new URL("/connexion/validation", origine);
  lien.searchParams.set("jeton", jeton);
  try {
    await envoyerLienConnexion(adresse, lien.toString());
  } catch (erreur) {
    console.error(
      "Échec de l'envoi SMTP. Vérifiez que Mailpit est actif et que ses paramètres sont corrects.",
      erreur instanceof Error ? erreur.name : "Erreur inconnue",
    );
  }
}

export async function ouvrirSessionAvecLien(jeton: unknown): Promise<string | null> {
  if (typeof jeton !== "string" || !JETON_BASE64URL.test(jeton)) return null;

  const maintenant = new Date();
  const appareil = randomBytes(32).toString("base64url");
  const enseignantId = await consommerLienConnexion(
    empreinte(jeton),
    empreinte(appareil),
    maintenant,
    new Date(maintenant.getTime() + DUREE_APPAREIL_MS),
  );
  if (!enseignantId || !(await enseignantParId(enseignantId))) return null;
  return appareil;
}

export async function definirCookieAppareil(jeton: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(NOM_COOKIE_APPAREIL, jeton, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: DUREE_APPAREIL_MS / 1000,
  });
}

export async function enseignantConnecte(): Promise<Enseignant> {
  const jeton = (await cookies()).get(NOM_COOKIE_APPAREIL)?.value;
  if (!jeton || !JETON_BASE64URL.test(jeton)) redirect("/connexion");

  const enseignantId = await enseignantIdParAppareil(empreinte(jeton), new Date());
  const enseignant = enseignantId ? await enseignantParId(enseignantId) : undefined;
  if (!enseignant) redirect("/connexion");
  return enseignant;
}

export async function fermerSession(): Promise<void> {
  const cookieStore = await cookies();
  const jeton = cookieStore.get(NOM_COOKIE_APPAREIL)?.value;
  if (jeton && JETON_BASE64URL.test(jeton)) {
    await revoquerAppareil(empreinte(jeton), new Date());
  }
  cookieStore.delete(NOM_COOKIE_APPAREIL);
}
