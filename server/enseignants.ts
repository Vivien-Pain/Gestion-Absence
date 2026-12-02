import "server-only";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { slug } from "@/lib/format";
import type { Enseignant } from "@/types";

/*
 * MODULE ENSEIGNANTS — « qui est le prof ? »
 *
 * Source : data/ListeEnseignants.csv (colonnes « NOM,Prénom,Email »), fournie par l'administration.
 *
 * Chaque enseignant reçoit un identifiant (« jeton de nom ») calculé à partir de « NOM Prénom » :
 *   « MORA Frédéric » → mora-frederic
 * Le planning ICS écrit les profs de la même façon (« MORA Frédéric »), donc le même calcul
 * sur le planning donne le même identifiant : c'est ce qui relie un prof à ses séances
 * (voir server/planning.ts).
 *
 * - getEnseignants()      : la liste complète (lue une fois par processus serveur) ;
 * - enseignantParEmail()  : recherche un enseignant par son adresse ;
 * - enseignantParId()     : retrouve un enseignant à partir du cookie reconnu.
 */

const DOSSIER_DONNEES = path.join(process.cwd(), "data");

/** Libellé du planning (« MORA Frédéric ») → identifiant (« mora-frederic »). */
export function idEnseignant(libelle: string): string {
  return slug(libelle);
}

/** Construit un enseignant à partir de son libellé du planning (nom en majuscules, puis prénom). */
export function versEnseignant(libelle: string, email: string | null = null): Enseignant {
  const mots = libelle.split(" ");
  const nomMots: string[] = [];
  while (mots.length > 1 && /^[A-ZÀ-ÖØ-Þ'-]+$/.test(mots[0])) nomMots.push(mots.shift() as string);
  return { id: idEnseignant(libelle), nom: nomMots.join(" "), prenom: mots.join(" "), libellePlanning: libelle, email };
}

/** Découpe une ligne CSV (séparateur virgule, champs éventuellement entre guillemets). */
function cellules(ligne: string): string[] {
  const resultat: string[] = [];
  let courant = "";
  let guillemets = false;
  for (let i = 0; i < ligne.length; i++) {
    const c = ligne[i];
    if (c === '"' && guillemets && ligne[i + 1] === '"') {
      courant += '"';
      i++;
    } else if (c === '"') {
      guillemets = !guillemets;
    } else if (c === "," && !guillemets) {
      resultat.push(courant.trim());
      courant = "";
    } else {
      courant += c;
    }
  }
  resultat.push(courant.trim());
  return resultat;
}

async function lireListe(): Promise<Enseignant[]> {
  const fichier = (await readdir(DOSSIER_DONNEES)).find((f) => /enseignants.*\.csv$/i.test(f));
  if (!fichier) return [];

  const lignes = (await readFile(path.join(DOSSIER_DONNEES, fichier), "utf-8"))
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim());
  const entete = cellules(lignes[0] ?? "").map(slug);
  const iNom = entete.indexOf("nom");
  const iPrenom = entete.indexOf("prenom");
  const iEmail = entete.indexOf("email");
  if (iNom < 0 || iPrenom < 0) return [];

  return lignes.slice(1).flatMap((ligne) => {
    const c = cellules(ligne);
    const nom = (c[iNom] ?? "").toUpperCase();
    const prenom = c[iPrenom] ?? "";
    if (!nom || !prenom) return [];
    const email = iEmail >= 0 ? (c[iEmail] ?? "").toLowerCase() : "";
    return [{ id: idEnseignant(`${nom} ${prenom}`), nom, prenom, libellePlanning: `${nom} ${prenom}`, email: email || null }];
  });
}

// Lu une fois par processus serveur : relancer le serveur après avoir remplacé le CSV.
let cache: Promise<Enseignant[]> | null = null;

export function getEnseignants(): Promise<Enseignant[]> {
  cache ??= lireListe();
  return cache;
}

export async function enseignantParId(id: string): Promise<Enseignant | undefined> {
  return (await getEnseignants()).find((enseignant) => enseignant.id === id);
}

export async function enseignantParEmail(email: string): Promise<Enseignant | undefined> {
  const adresse = email.trim().toLowerCase();
  return (await getEnseignants()).find((enseignant) => enseignant.email?.trim().toLowerCase() === adresse);
}
