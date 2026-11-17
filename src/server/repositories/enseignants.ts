import "server-only";
import type { Enseignant } from "@/types";
import { getSeances } from "@/server/repositories/seances";
import { lireListeEnseignants } from "@/server/sources/liste-enseignants";
import { versEnseignant } from "@/server/sources/planning-ics";

/*
 * Enseignants : la liste de l'administration (avec e-mail), complétée par les noms
 * du planning qui n'y figurent pas (sans e-mail, ils ne pourront pas se connecter).
 * Chargé une fois par processus serveur. À remplacer par la base de données (règle 03).
 */
let cache: Promise<Enseignant[]> | null = null;

async function charger(): Promise<Enseignant[]> {
  const parId = new Map((await lireListeEnseignants()).map((e) => [e.id, e]));
  for (const libelle of new Set((await getSeances()).flatMap((s) => s.enseignants))) {
    const enseignant = versEnseignant(libelle);
    if (!parId.has(enseignant.id)) parId.set(enseignant.id, enseignant);
  }
  return Array.from(parId.values()).sort(
    (a, b) => a.nom.localeCompare(b.nom, "fr") || a.prenom.localeCompare(b.prenom, "fr"),
  );
}

export function getEnseignants(): Promise<Enseignant[]> {
  cache ??= charger();
  return cache;
}

export async function getEnseignant(id: string): Promise<Enseignant | undefined> {
  return (await getEnseignants()).find((e) => e.id === id);
}

/** Recherche par e-mail, sans tenir compte de la casse (connexion par lien magique). */
export async function getEnseignantParEmail(email: string): Promise<Enseignant | undefined> {
  const cherche = email.trim().toLowerCase();
  if (!cherche) return undefined;
  return (await getEnseignants()).find((e) => e.email === cherche);
}
