import "server-only";
import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import { estAVenir, estEnCours, estVerrouille, JOUR_MS, JOURS_RAPPEL_NON_SAISIS } from "@/server/heure";
import { listeAppel, seancesDuProf } from "@/server/planning";
import type { Appel, ChangementHistorique, Enseignant, EtatSeance, Etudiant, Marques, Seance, Statut, StatutMarque } from "@/types";

/*
 * MODULE ABSENCES — « enregistrer l'appel »
 *
 * On ne stocke QUE les absents et les retards. Un étudiant sans ligne est présent.
 * L'« appel » (une ligne par séance) sert seulement à distinguer « tout le monde était là »
 * de « l'appel n'a pas été fait ».
 *
 * Stockage : base MySQL décrite dans schema.sql (appels, absences et données d'authentification).
 * C'est le SEUL fichier qui accède à la base (règle 01) : les lignes SQL sont converties ici
 * en données du domaine, le reste de l'application ne voit jamais de ligne SQL brute.
 * Toutes les requêtes sont paramétrées (« ? »), toutes les dates sont en UTC.
 */

/* ---------- Connexion ---------- */

// Un seul pool par processus. Il est gardé sur globalThis pour survivre au rechargement à chaud
// en développement (sinon chaque modification de fichier ouvrirait de nouvelles connexions).
const globalPourPool = globalThis as typeof globalThis & { poolPresences?: Pool };

function base(): Pool {
  if (!globalPourPool.poolPresences) {
    const uri = process.env.DATABASE_URL;
    if (!uri) {
      throw new Error("DATABASE_URL manquante : ajoutez la connexion MySQL dans .env.local (voir README, section Installation).");
    }
    globalPourPool.poolPresences = mysql.createPool({
      uri,
      timezone: "Z", // DATETIME lus et écrits en UTC
      charset: "utf8mb4",
      connectionLimit: 10,
    });
  }
  return globalPourPool.poolPresences;
}

/* ---------- Lecture ---------- */

interface LigneAppel extends RowDataPacket {
  id: number;
  seance_uid: string;
  enseignant_id: string;
  valide_le: Date;
  modifie_le: Date | null;
}

interface LigneAbsence extends RowDataPacket {
  appel_id: number;
  etudiant_id: string;
  type: StatutMarque;
}

function versAppel(ligne: LigneAppel, absences: LigneAbsence[]): Appel {
  const marques: Marques = {};
  for (const a of absences) if (a.appel_id === ligne.id) marques[a.etudiant_id] = a.type;
  return {
    seanceId: ligne.seance_uid,
    enseignantId: ligne.enseignant_id,
    valideLe: ligne.valide_le.toISOString(),
    modifieLe: ligne.modifie_le?.toISOString() ?? null,
    marques,
  };
}

/** Lit les appels de ces séances (avec leurs absents et retards), sur le pool ou dans une transaction. */
async function lireAppels(
  executeur: Pool | PoolConnection,
  seanceIds: string[],
  verrouiller = false,
): Promise<{ appels: Record<string, Appel>; ids: Record<string, number> }> {
  if (seanceIds.length === 0) return { appels: {}, ids: {} };

  const marqueurs = seanceIds.map(() => "?").join(", ");
  const [lignes] = await executeur.execute<LigneAppel[]>(
    `SELECT id, seance_uid, enseignant_id, valide_le, modifie_le FROM appel WHERE seance_uid IN (${marqueurs})${verrouiller ? " FOR UPDATE" : ""}`,
    seanceIds,
  );
  if (lignes.length === 0) return { appels: {}, ids: {} };

  const appelIds = lignes.map((l) => l.id);
  const [absences] = await executeur.execute<LigneAbsence[]>(
    `SELECT appel_id, etudiant_id, type FROM absence WHERE appel_id IN (${appelIds.map(() => "?").join(", ")})`,
    appelIds,
  );

  const appels: Record<string, Appel> = {};
  const ids: Record<string, number> = {};
  for (const ligne of lignes) {
    appels[ligne.seance_uid] = versAppel(ligne, absences);
    ids[ligne.seance_uid] = ligne.id;
  }
  return { appels, ids };
}

export async function getAppel(seanceId: string): Promise<Appel | undefined> {
  return (await lireAppels(base(), [seanceId])).appels[seanceId];
}

/** Appels déjà faits parmi ces séances : { [seanceId]: appel }. Une séance absente du résultat n'a pas d'appel. */
export async function getAppels(seanceIds: string[]): Promise<Record<string, Appel>> {
  return (await lireAppels(base(), Array.from(new Set(seanceIds)))).appels;
}

interface LigneLimiteConnexion extends RowDataPacket {
  demandes: number;
}

interface LigneJetonConnexion extends RowDataPacket {
  enseignant_id: string;
}

async function incrementerLimiteConnexion(
  connexion: PoolConnection,
  cleHash: string,
  instant: Date,
  limite: number,
): Promise<boolean> {
  const debutFenetre = new Date(instant.getTime() - 60 * 60 * 1000);
  await connexion.execute(
    `INSERT INTO limite_connexion (cle_hash, fenetre_debut, demandes)
     VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE
       demandes = IF(fenetre_debut <= ?, 1, LEAST(demandes + 1, 65535)),
       fenetre_debut = IF(fenetre_debut <= ?, ?, fenetre_debut)`,
    [cleHash, instant, debutFenetre, debutFenetre, instant],
  );
  const [lignes] = await connexion.execute<LigneLimiteConnexion[]>(
    "SELECT demandes FROM limite_connexion WHERE cle_hash = ?",
    [cleHash],
  );
  return (lignes[0]?.demandes ?? limite + 1) <= limite;
}

/** Enregistre une demande de lien après limitation par adresse e-mail et adresse IP. */
export async function enregistrerDemandeLienConnexion(
  enseignantId: string | null,
  jetonHash: string | null,
  empreinteEmail: string,
  empreinteIp: string,
  instant: Date,
  expireLe: Date,
): Promise<boolean> {
  const connexion = await base().getConnection();
  try {
    await connexion.beginTransaction();
    const seuilNettoyage = new Date(instant.getTime() - 60 * 60 * 1000);
    await connexion.execute("DELETE FROM lien_connexion WHERE expire_le <= ?", [instant]);
    await connexion.execute(
      "DELETE FROM appareil WHERE expire_le <= ? OR revoque_le <= ?",
      [instant, seuilNettoyage],
    );
    await connexion.execute("DELETE FROM limite_connexion WHERE fenetre_debut <= ?", [seuilNettoyage]);
    const limites = [
      { cle: empreinteEmail, maximum: 5 },
      { cle: empreinteIp, maximum: 20 },
    ].sort((a, b) => a.cle.localeCompare(b.cle));
    let autorisee = true;
    for (const limite of limites) {
      if (!(await incrementerLimiteConnexion(connexion, limite.cle, instant, limite.maximum))) {
        autorisee = false;
      }
    }

    if (autorisee && enseignantId && jetonHash) {
      await connexion.execute(
        `INSERT INTO lien_connexion (enseignant_id, jeton_hash, cree_le, expire_le)
         VALUES (?, ?, ?, ?)`,
        [enseignantId, jetonHash, instant, expireLe],
      );
    }
    await connexion.commit();
    return autorisee;
  } catch (erreur) {
    await connexion.rollback();
    throw erreur;
  } finally {
    connexion.release();
  }
}

/** Consomme un lien à usage unique et crée l'appareil reconnu dans la même transaction. */
export async function consommerLienConnexion(
  jetonHash: string,
  appareilHash: string,
  instant: Date,
  expirationAppareil: Date,
): Promise<string | null> {
  const connexion = await base().getConnection();
  try {
    await connexion.beginTransaction();
    const [lignes] = await connexion.execute<LigneJetonConnexion[]>(
      `SELECT enseignant_id
       FROM lien_connexion
       WHERE jeton_hash = ? AND expire_le > ? AND utilise_le IS NULL
       FOR UPDATE`,
      [jetonHash, instant],
    );
    const enseignantId = lignes[0]?.enseignant_id;
    if (!enseignantId) {
      await connexion.rollback();
      return null;
    }

    await connexion.execute(
      "UPDATE lien_connexion SET utilise_le = ? WHERE jeton_hash = ?",
      [instant, jetonHash],
    );
    await connexion.execute(
      `INSERT INTO appareil (enseignant_id, jeton_hash, cree_le, expire_le)
       VALUES (?, ?, ?, ?)`,
      [enseignantId, appareilHash, instant, expirationAppareil],
    );
    await connexion.commit();
    return enseignantId;
  } catch (erreur) {
    await connexion.rollback();
    throw erreur;
  } finally {
    connexion.release();
  }
}

export async function enseignantIdParAppareil(appareilHash: string, instant: Date): Promise<string | null> {
  const [lignes] = await base().execute<LigneJetonConnexion[]>(
    `SELECT enseignant_id
     FROM appareil
     WHERE jeton_hash = ? AND expire_le > ? AND revoque_le IS NULL`,
    [appareilHash, instant],
  );
  return lignes[0]?.enseignant_id ?? null;
}

export async function revoquerAppareil(appareilHash: string, instant: Date): Promise<void> {
  await base().execute(
    "UPDATE appareil SET revoque_le = ? WHERE jeton_hash = ? AND revoque_le IS NULL",
    [instant, appareilHash],
  );
}

/* ---------- Règles ---------- */

/**
 * Validation automatique : une séance appelable dont l'appel n'a pas été fait est considérée
 * « tous présents » une fois sa journée passée (après 23:59). Rien n'est écrit en base :
 * l'appel n'est créé que si quelqu'un le modifie ensuite (avec un motif).
 */
export function estAutoValide(seance: Seance, appel: Appel | undefined, instant: Date): boolean {
  return !appel && seance.appelable && estVerrouille(seance, instant);
}

export function etatSeance(seance: Seance, appel: Appel | undefined, instant: Date): EtatSeance {
  if (seance.annulee) return "annule";
  if (!seance.appelable) return "sans-appel";
  if (appel || estAutoValide(seance, appel, instant)) return "saisi";
  if (estEnCours(seance, instant)) return "en-cours";
  return estAVenir(seance, instant) ? "a-venir" : "non-saisi";
}

/** Le prof anime la séance, ou il a déjà fait cet appel, ou il la remplace pendant qu'elle a lieu. */
export function peutFaireAppel(enseignant: Enseignant, seance: Seance, appel: Appel | undefined, instant: Date): boolean {
  if (!seance.appelable) return false;
  if (seance.enseignantIds.includes(enseignant.id)) return true;
  if (appel?.enseignantId === enseignant.id) return true;
  return estEnCours(seance, instant);
}

/**
 * Séances passées du prof (14 derniers jours) dont l'appel n'a pas été fait, la plus récente d'abord.
 * Avec la validation automatique, il ne reste en pratique que les séances terminées du jour même.
 */
export async function seancesNonSaisies(enseignant: Enseignant, instant: Date): Promise<Seance[]> {
  const depuis = instant.getTime() - JOURS_RAPPEL_NON_SAISIS * JOUR_MS;
  const candidates = (await seancesDuProf(enseignant)).filter(
    (s) => Date.parse(s.debut) >= depuis && etatSeance(s, undefined, instant) === "non-saisi",
  );
  const appels = await getAppels(candidates.map((s) => s.id));
  return candidates.filter((s) => !appels[s.id]).reverse();
}

/* ---------- Enregistrement ---------- */

export type ResultatAppel = { ok: true } | { ok: false; erreur: string; statut: 400 | 403 | 404 | 409 };

/** Écrit l'appel, ses absences et l'historique. Appelée dans la transaction de validerAppel. */
async function ecrireAppel(
  connexion: PoolConnection,
  enseignant: Enseignant,
  seance: Seance,
  inscrits: Map<string, Etudiant>,
  appelId: number | undefined,
  changements: ChangementHistorique[],
  instant: Date,
): Promise<void> {
  let id = appelId;
  if (id === undefined) {
    // Premier enregistrement : copie figée de la séance (export juste même si le planning change).
    const [resultat] = await connexion.execute<ResultSetHeader>(
      `INSERT INTO appel (seance_uid, enseignant_id, matiere, type_seance, groupes, salle, debut, fin, nb_etudiants, valide_le, modifie_le)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        seance.id,
        enseignant.id,
        seance.matiere,
        seance.type,
        seance.groupeIds.join(","),
        seance.salle,
        new Date(seance.debut),
        new Date(seance.fin),
        inscrits.size,
        instant,
        // Appel validé automatiquement puis corrigé : c'est une modification (motif dans l'historique).
        estVerrouille(seance, instant) ? instant : null,
      ],
    );
    id = resultat.insertId;
  } else {
    await connexion.execute("UPDATE appel SET modifie_le = ?, nb_etudiants = ? WHERE id = ?", [instant, inscrits.size, id]);
  }

  for (const c of changements) {
    if (c.apres === "present") {
      // Remis présent : on supprime la ligne (pas de ligne = présent).
      await connexion.execute("DELETE FROM absence WHERE appel_id = ? AND etudiant_id = ?", [id, c.etudiantId]);
    } else {
      const etudiant = inscrits.get(c.etudiantId);
      if (!etudiant) continue;
      // Date, matière et salle recopiées depuis la ligne de l'appel : les deux tables restent identiques.
      await connexion.execute(
        `INSERT INTO absence (appel_id, etudiant_id, etudiant_nom, etudiant_prenom, groupe, date_cours, matiere, salle, type)
         SELECT ap.id, ?, ?, ?, ?, ap.debut, ap.matiere, ap.salle, ? FROM appel ap WHERE ap.id = ?
         ON DUPLICATE KEY UPDATE type = ?`,
        [etudiant.id, etudiant.nom, etudiant.prenom, etudiant.groupeId, c.apres, id, c.apres],
      );
    }
    await connexion.execute(
      "INSERT INTO absence_historique (appel_id, etudiant_id, avant, apres, enseignant_id, motif, le) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [id, c.etudiantId, c.avant, c.apres, c.enseignantId, c.motif, instant],
    );
  }
}

/**
 * Enregistre l'appel complet d'une séance (idempotent, règle 02) : les marques reçues
 * remplacent l'état précédent, et chaque changement de statut est ajouté à l'historique.
 * Tout se fait dans une seule transaction ; la ligne de l'appel est verrouillée (FOR UPDATE)
 * pour que deux enregistrements simultanés ne se mélangent pas.
 */
export async function validerAppel(
  enseignant: Enseignant,
  seance: Seance,
  marquesRecues: Marques,
  motif: string | null,
  instant: Date,
): Promise<ResultatAppel> {
  // On ne garde que les étudiants de la liste d'appel, et uniquement les absents et retards.
  const inscrits = new Map((await listeAppel(seance)).map((e) => [e.id, e]));
  const marques: Marques = {};
  for (const [id, statut] of Object.entries(marquesRecues)) {
    if (inscrits.has(id) && (statut === "absent" || statut === "retard")) marques[id] = statut;
  }
  const motifPropre = motif?.trim() || null;

  const connexion = await base().getConnection();
  try {
    await connexion.beginTransaction();
    const lu = await lireAppels(connexion, [seance.id], true);
    const precedent = lu.appels[seance.id];

    if (!peutFaireAppel(enseignant, seance, precedent, instant)) {
      await connexion.rollback();
      return { ok: false, erreur: "Vous ne pouvez pas faire l'appel de cette séance.", statut: 403 };
    }
    // Verrouillé : appel déjà fait, ou validé automatiquement (tous présents) après la journée du cours.
    if (estVerrouille(seance, instant) && !motifPropre) {
      await connexion.rollback();
      return { ok: false, erreur: "Cet appel est verrouillé : indiquez un motif pour le modifier.", statut: 409 };
    }

    const avant = precedent?.marques ?? {};
    const changements: ChangementHistorique[] = [];
    for (const id of new Set([...Object.keys(avant), ...Object.keys(marques)])) {
      const a: Statut = avant[id] ?? "present";
      const b: Statut = marques[id] ?? "present";
      if (a !== b) {
        changements.push({ seanceId: seance.id, etudiantId: id, avant: a, apres: b, enseignantId: enseignant.id, motif: motifPropre, le: instant.toISOString() });
      }
    }

    await ecrireAppel(connexion, enseignant, seance, inscrits, lu.ids[seance.id], changements, instant);
    await connexion.commit();
    return { ok: true };
  } catch (erreur) {
    await connexion.rollback();
    throw erreur;
  } finally {
    connexion.release();
  }
}
