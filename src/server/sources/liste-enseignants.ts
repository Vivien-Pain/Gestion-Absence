import "server-only";
import { readFile, readdir } from "node:fs/promises";
import { slug } from "@/lib/format";
import type { Enseignant } from "@/types";
import { cheminDonnees } from "./planning-ics";

/*
 * Lecture de la liste des enseignants fournie par l'administration :
 * src/data/ListeEnseignants.csv, colonnes « NOM,Prénom,Email ».
 * Le libellé « NOM Prénom » est celui du planning : il sert à rapprocher les deux sources.
 */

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

export async function lireListeEnseignants(): Promise<Enseignant[]> {
  const fichier = (await readdir(cheminDonnees())).find((f) => /enseignants.*\.csv$/i.test(f));
  if (!fichier) return [];

  const lignes = (await readFile(cheminDonnees(fichier), "utf-8"))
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
    const libelle = `${nom} ${prenom}`;
    const email = iEmail >= 0 ? (c[iEmail] ?? "").toLowerCase() : "";
    return [{ id: slug(libelle), nom, prenom, libellePlanning: libelle, email: email || null }];
  });
}
