import "server-only";
import path from "node:path";

/** Fichiers sources locaux (fiches d'appel, liste des enseignants, trombinoscopes) : dossier data/ à la racine. */
export function cheminDonnees(fichier = ""): string {
  return path.join(process.cwd(), "data", fichier);
}
