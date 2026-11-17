import "server-only";
import type { Annee, Etudiant, Groupe, Seance } from "@/types";
import { lireFichesAppel } from "@/server/sources/fiches-appel";

// Chargé une fois par processus serveur. À remplacer par la base de données (règle 03).
let cache: ReturnType<typeof lireFichesAppel> | null = null;

function donnees() {
  cache ??= lireFichesAppel();
  return cache;
}

export async function getGroupes(): Promise<Groupe[]> {
  return (await donnees()).groupes;
}

export async function getNombreGroupes(annee: Annee): Promise<number> {
  return (await getGroupes()).filter((g) => g.annee === annee).length;
}

/** Liste d'appel : étudiants de tous les groupes de la séance, triés par nom puis prénom. */
export async function getEtudiantsDeSeance(seance: Pick<Seance, "groupeIds">): Promise<Etudiant[]> {
  const groupes = new Set(seance.groupeIds);
  return (await donnees()).etudiants
    .filter((e) => groupes.has(e.groupeId))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr") || a.prenom.localeCompare(b.prenom, "fr"));
}
