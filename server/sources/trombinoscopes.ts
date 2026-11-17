import "server-only";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { Annee } from "@/types";
import { cheminDonnees } from "./dossier-donnees";

/*
 * Lecture des trombinoscopes : data/trombinoscopes/MMI1, MMI2, MMI3,
 * une photo par étudiant nommée « NOM Prénom.jpg ».
 * Données personnelles : affichées seulement sur l'écran d'appel de la séance (règle 05).
 */

const DOSSIER = "trombinoscopes";

const EXTENSIONS_IMAGE = new Set([".jpg", ".jpeg", ".png", ".webp"]);

/**
 * Clé de rapprochement fiche d'appel ↔ photo : mots du nom et du prénom, sans accents,
 * en minuscules et triés. L'ordre des prénoms ou un tiret en plus ne gênent donc pas
 * (« MALHAO-MARROT Nicolas - Ashley » = « MALHAO-MARROT Ashley Nicolas »).
 * Le suffixe « - CA » ajouté au nom des alternants dans les fiches est ignoré.
 */
export function clePhoto(nom: string, prenom: string): string {
  return `${nom.replace(/\s+-\s+CA$/i, "")} ${prenom}`
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .sort()
    .join(" ");
}

/** Photos disponibles par promo : clé (voir clePhoto) → chemin du fichier. */
export async function lireTrombinoscopes(): Promise<Map<Annee, Map<string, string>>> {
  const photos = new Map<Annee, Map<string, string>>();

  for (const annee of [1, 2, 3] as const) {
    const dossier = cheminDonnees(path.join(DOSSIER, `MMI${annee}`));
    let fichiers: string[];
    try {
      fichiers = await readdir(dossier);
    } catch {
      continue; // Promo sans trombinoscope : les initiales restent affichées.
    }

    const parCle = new Map<string, string>();
    for (const fichier of fichiers) {
      const extension = path.extname(fichier).toLowerCase();
      if (!EXTENSIONS_IMAGE.has(extension)) continue;
      parCle.set(clePhoto(path.basename(fichier, path.extname(fichier)), ""), path.join(dossier, fichier));
    }
    photos.set(annee, parCle);
  }

  return photos;
}

/** Côté de la miniature (px) : 2× la taille d'affichage (44 px) pour les écrans haute densité. */
const COTE_MINIATURE = 96;

/**
 * Miniature carrée d'une photo, en data URI WebP (quelques Ko) à insérer directement
 * dans la page : pas de route ni de fichier public pour les photos (règle 05).
 */
export async function lireMiniature(chemin: string): Promise<string> {
  const contenu = await sharp(await readFile(chemin))
    .rotate()
    .resize(COTE_MINIATURE, COTE_MINIATURE, { fit: "cover", position: "attention" })
    .webp({ quality: 70 })
    .toBuffer();
  return `data:image/webp;base64,${contenu.toString("base64")}`;
}
