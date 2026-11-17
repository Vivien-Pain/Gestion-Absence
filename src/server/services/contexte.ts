import "server-only";
import { connection } from "next/server";
import { slug } from "@/lib/format";
import { getEnseignant } from "@/server/repositories/enseignants";
import { versEnseignant } from "@/server/sources/planning-ics";
import type { Enseignant } from "@/types";

/**
 * Heure courante. À appeler uniquement dans un composant enveloppé de <Suspense>.
 * DEMO_MAINTENANT (ISO 8601) permet de simuler un autre instant en développement.
 */
export async function maintenant(): Promise<Date> {
  await connection();
  const simule = process.env.DEMO_MAINTENANT;
  return simule ? new Date(simule) : new Date();
}

/**
 * Enseignant connecté.
 * Provisoire : en attendant le lien magique (règle 05), l'enseignant est fixé
 * par DEMO_ENSEIGNANT (libellé du planning, ex. « MORA Frédéric »), cherché
 * dans la liste des enseignants pour récupérer son e-mail.
 */
export async function enseignantConnecte(): Promise<Enseignant> {
  await connection();
  const libelle = process.env.DEMO_ENSEIGNANT ?? "MORA Frédéric";
  return (await getEnseignant(slug(libelle))) ?? versEnseignant(libelle);
}
