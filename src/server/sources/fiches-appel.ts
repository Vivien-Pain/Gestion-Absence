import "server-only";
import { readdir } from "node:fs/promises";
import readXlsxFile from "read-excel-file/node";
import { slug } from "@/lib/format";
import type { Annee, Etudiant, Groupe } from "@/types";
import { cheminDonnees } from "./planning-ics";

/*
 * Lecture des fiches d'appel Excel (une par promo : « Fiche Appel - TD TP - MMI1 … .xlsx »).
 * Chaque fiche contient des blocs « TD1 - G1 », « TD2 - G3 »… avec en dessous
 * NOM (colonne suivante) et Prénom (colonne d'après).
 */

type Cellule = string | number | boolean | Date | null;

function texte(valeur: Cellule): string {
  return valeur === null || valeur === undefined ? "" : String(valeur).replace(/ /g, " ").replace(/\s+/g, " ").trim();
}

const ENTETE = /^TD\s*(\d)\s*-\s*G(\d+)$/i;

/** Étudiant tel que lu dans la fiche ; la photo est rattachée par le repository. */
export type EtudiantFiche = Omit<Etudiant, "photo">;

export async function lireFichesAppel(): Promise<{ groupes: Groupe[]; etudiants: EtudiantFiche[] }> {
  const fichiers = (await readdir(cheminDonnees())).filter((f) => /MMI[123].*\.xlsx$/i.test(f));
  const groupes: Groupe[] = [];
  const etudiants: EtudiantFiche[] = [];

  for (const fichier of fichiers) {
    const annee = Number(/MMI(\d)/i.exec(fichier)?.[1]) as Annee;
    const feuilles = await readXlsxFile(cheminDonnees(fichier));
    const lignes = feuilles[0]?.data as Cellule[][] | undefined;
    if (!lignes) continue;

    lignes.forEach((ligne, r) => {
      ligne.forEach((cellule, c) => {
        const entete = ENTETE.exec(texte(cellule));
        if (!entete) return;

        const groupe: Groupe = { id: `BUT${annee}-G${entete[2]}`, annee, numero: Number(entete[2]), td: Number(entete[1]) };
        const membres: EtudiantFiche[] = [];

        for (let i = r + 1; i < lignes.length; i++) {
          if (ENTETE.test(texte(lignes[i][c]))) break;
          const nom = texte(lignes[i][c + 1]);
          const prenom = texte(lignes[i][c + 2]);
          if (!nom && !prenom) break;
          membres.push({ id: slug(`${groupe.id}-${nom}-${prenom}`), nom: nom.toUpperCase(), prenom, groupeId: groupe.id });
        }

        if (membres.length > 0) {
          groupes.push(groupe);
          etudiants.push(...membres);
        }
      });
    });
  }

  return { groupes, etudiants };
}
