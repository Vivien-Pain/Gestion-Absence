import "server-only";
import { anneeUniversitaire, dateHeureParis, libelleEtat, semestre } from "@/lib/format";
import { creerAppel, ecrireAbsence } from "@/server/absences";
import { base, transaction, type PoolConnection, type ResultSetHeader, type RowDataPacket } from "@/server/base";
import { getEnseignants } from "@/server/enseignants";
import { DELAI_JUSTIFICATION_MS, MARGE_AVANT_DEBUT_MIN, MINUTE_MS } from "@/server/heure";
import { getSeance, listeAppel } from "@/server/planning";
import type {
  AbsenceAdmin,
  ActionAdmin,
  Administrateur,
  Enseignant,
  EtatJustification,
  FiltresAbsences,
  StatutMarque,
} from "@/types";

/*
 * MODULE ADMINISTRATION — tout ce que fait la scolarité :
 *   - liste des absences filtrable, changement d'état, ajout, suppression (sans trace), export CSV ;
 *   - statistiques par semestre ;
 *   - comptes admin, accès des enseignants, réglages ;
 *   - requêtes des rappels automatiques (orchestrés par server/rappels.ts).
 * Ce module ne vérifie pas qui appelle : chaque Server Action commence par adminConnecte().
 */

/* =====================================================================
 * Comptes administrateurs
 * ===================================================================== */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailValide(email: string): boolean {
  return email.length <= 254 && EMAIL.test(email);
}

/** Adresses déclarées dans ADMIN_EMAILS (.env.local) : premiers admins, non modifiables depuis l'interface. */
function adminsConfigures(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(emailValide);
}

interface LigneAdmin extends RowDataPacket {
  email: string;
  cree_le: Date;
  cree_par: string | null;
}

export async function estAdmin(email: string): Promise<boolean> {
  const adresse = email.trim().toLowerCase();
  if (adminsConfigures().includes(adresse)) return true;
  const [lignes] = await base().execute<LigneAdmin[]>("SELECT email FROM administrateur WHERE email = ?", [adresse]);
  return lignes.length > 0;
}

export async function listerAdmins(): Promise<Administrateur[]> {
  const [lignes] = await base().execute<LigneAdmin[]>("SELECT email, cree_le, cree_par FROM administrateur ORDER BY email");
  const configures = adminsConfigures();
  const liste: Administrateur[] = configures.map((email) => ({ email, configure: true, creeLe: null, creePar: null }));
  for (const l of lignes) {
    if (!configures.includes(l.email)) {
      liste.push({ email: l.email, configure: false, creeLe: l.cree_le.toISOString(), creePar: l.cree_par });
    }
  }
  return liste;
}

export type ResultatAdmin = { ok: true; message: string } | { ok: false; erreur: string };

export async function ajouterAdmin(email: string, par: string, instant: Date): Promise<ResultatAdmin> {
  const adresse = email.trim().toLowerCase();
  if (!emailValide(adresse)) return { ok: false, erreur: "Adresse e-mail invalide." };
  if (await estAdmin(adresse)) return { ok: false, erreur: `${adresse} est déjà administrateur.` };
  await base().execute("INSERT INTO administrateur (email, cree_le, cree_par) VALUES (?, ?, ?)", [adresse, instant, par]);
  return { ok: true, message: `${adresse} est maintenant administrateur.` };
}

/** Retire un admin et ferme ses sessions. Impossible pour soi-même et pour les adresses de ADMIN_EMAILS. */
export async function retirerAdmin(email: string, par: string, instant: Date): Promise<ResultatAdmin> {
  const adresse = email.trim().toLowerCase();
  if (adresse === par) return { ok: false, erreur: "Vous ne pouvez pas retirer votre propre compte." };
  if (adminsConfigures().includes(adresse)) {
    return { ok: false, erreur: `${adresse} est déclaré dans ADMIN_EMAILS : retirez-le de .env.local.` };
  }
  await transaction(async (c) => {
    await c.execute("DELETE FROM administrateur WHERE email = ?", [adresse]);
    await c.execute("UPDATE appareil SET revoque_le = ? WHERE espace = 'admin' AND compte_id = ? AND revoque_le IS NULL", [instant, adresse]);
  });
  return { ok: true, message: `${adresse} n'est plus administrateur.` };
}

/* =====================================================================
 * Accès des enseignants
 * ===================================================================== */

interface LigneBlocage extends RowDataPacket {
  enseignant_id: string;
  bloque_le: Date;
  bloque_par: string;
}

interface LigneNombre extends RowDataPacket {
  compte_id: string;
  nombre: number;
}

export async function estEnseignantBloque(enseignantId: string): Promise<boolean> {
  const [lignes] = await base().execute<LigneBlocage[]>("SELECT enseignant_id FROM enseignant_acces WHERE enseignant_id = ?", [enseignantId]);
  return lignes.length > 0;
}

export interface AccesEnseignant {
  enseignant: Enseignant;
  bloqueLe: string | null;
  bloquePar: string | null;
  /** Appareils reconnus encore valides */
  appareils: number;
}

export async function listerAccesEnseignants(instant: Date): Promise<AccesEnseignant[]> {
  const [[blocages], [appareils]] = await Promise.all([
    base().execute<LigneBlocage[]>("SELECT enseignant_id, bloque_le, bloque_par FROM enseignant_acces"),
    base().execute<LigneNombre[]>(
      `SELECT compte_id, COUNT(*) AS nombre FROM appareil
       WHERE espace = 'enseignant' AND expire_le > ? AND revoque_le IS NULL GROUP BY compte_id`,
      [instant],
    ),
  ]);
  const bloques = new Map(blocages.map((b) => [b.enseignant_id, b]));
  const nombres = new Map(appareils.map((a) => [a.compte_id, Number(a.nombre)]));
  return (await getEnseignants()).map((enseignant) => {
    const b = bloques.get(enseignant.id);
    return {
      enseignant,
      bloqueLe: b ? b.bloque_le.toISOString() : null,
      bloquePar: b?.bloque_par ?? null,
      appareils: nombres.get(enseignant.id) ?? 0,
    };
  });
}

async function revoquerAppareilsEnseignant(c: PoolConnection, enseignantId: string, instant: Date): Promise<void> {
  await c.execute(
    "UPDATE appareil SET revoque_le = ? WHERE espace = 'enseignant' AND compte_id = ? AND revoque_le IS NULL",
    [instant, enseignantId],
  );
}

/** Bloque un enseignant : plus de lien de connexion, et ses appareils reconnus sont déconnectés. */
export async function bloquerEnseignant(enseignantId: string, par: string, instant: Date): Promise<void> {
  await transaction(async (c) => {
    await c.execute(
      "INSERT INTO enseignant_acces (enseignant_id, bloque_le, bloque_par) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE bloque_le = bloque_le",
      [enseignantId, instant, par],
    );
    await revoquerAppareilsEnseignant(c, enseignantId, instant);
  });
}

export async function debloquerEnseignant(enseignantId: string): Promise<void> {
  await base().execute("DELETE FROM enseignant_acces WHERE enseignant_id = ?", [enseignantId]);
}

/** Déconnecte tous les appareils d'un enseignant (téléphone perdu…) sans le bloquer. */
export async function deconnecterEnseignant(enseignantId: string, instant: Date): Promise<void> {
  await transaction((c) => revoquerAppareilsEnseignant(c, enseignantId, instant));
}

/* =====================================================================
 * Liste des absences
 * ===================================================================== */

interface LigneAbsenceAdmin extends RowDataPacket {
  id: number;
  etudiant_id: string;
  etudiant_nom: string;
  etudiant_prenom: string;
  groupe: string;
  date_cours: Date;
  matiere: string;
  salle: string;
  type: StatutMarque;
  etat: EtatJustification | null;
  limite_justification: Date | null;
  rappels_envoyes: number;
}

interface LigneAction extends RowDataPacket {
  absence_id: number;
  action: ActionAdmin["action"];
  admin_email: string;
  etat_avant: EtatJustification | null;
  etat_apres: EtatJustification | null;
  texte: string;
  le: Date;
}

/** État réel : une absence « en attente » dont le délai est passé est non justifiée, même si la tâche des rappels n'est pas encore passée. */
function etatReel(etat: EtatJustification | null, limite: Date | null, instant: Date): EtatJustification | null {
  if (etat === "en_attente" && limite && limite.getTime() <= instant.getTime()) return "non_justifiee";
  return etat;
}

function sansAccents(texte: string): string {
  return texte.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

async function lireToutesAbsences(instant: Date): Promise<AbsenceAdmin[]> {
  const [lignes] = await base().execute<LigneAbsenceAdmin[]>(
    `SELECT id, etudiant_id, etudiant_nom, etudiant_prenom, groupe, date_cours, matiere, salle, type, etat, limite_justification, rappels_envoyes
     FROM absence ORDER BY date_cours DESC, etudiant_nom, etudiant_prenom`,
  );
  const [actions] = await base().execute<LigneAction[]>(
    "SELECT absence_id, action, admin_email, etat_avant, etat_apres, texte, le FROM absence_action ORDER BY le",
  );
  const parAbsence = new Map<number, ActionAdmin[]>();
  for (const a of actions) {
    const liste = parAbsence.get(a.absence_id) ?? [];
    liste.push({ action: a.action, adminEmail: a.admin_email, etatAvant: a.etat_avant, etatApres: a.etat_apres, texte: a.texte, le: a.le.toISOString() });
    parAbsence.set(a.absence_id, liste);
  }
  return lignes.map((l) => {
    const date = l.date_cours.toISOString();
    return {
      id: l.id,
      etudiantId: l.etudiant_id,
      etudiantNom: l.etudiant_nom,
      etudiantPrenom: l.etudiant_prenom,
      groupe: l.groupe,
      dateCours: date,
      matiere: l.matiere,
      salle: l.salle,
      type: l.type,
      etat: etatReel(l.etat, l.limite_justification, instant),
      limiteJustification: l.limite_justification?.toISOString() ?? null,
      semestre: semestre(l.matiere, l.groupe, date),
      anneeUniversitaire: anneeUniversitaire(date),
      rappelsEnvoyes: l.rappels_envoyes,
      actions: parAbsence.get(l.id) ?? [],
    };
  });
}

function correspond(a: AbsenceAdmin, f: FiltresAbsences): boolean {
  if (f.anneeUniversitaire && a.anneeUniversitaire !== f.anneeUniversitaire) return false;
  if (f.semestre && a.semestre !== f.semestre) return false;
  if (f.ressource && a.matiere !== f.ressource) return false;
  if (f.type && a.type !== f.type) return false;
  if (f.etat && a.etat !== f.etat) return false;
  if (f.nom) {
    const cherche = sansAccents(f.nom.trim());
    if (!sansAccents(`${a.etudiantNom} ${a.etudiantPrenom}`).includes(cherche)) return false;
  }
  return true;
}

export interface ListeAbsencesAdmin {
  absences: AbsenceAdmin[];
  /** Valeurs proposées dans les filtres (tirées de toutes les absences) */
  options: { annees: string[]; semestres: string[]; ressources: string[] };
}

export async function listerAbsences(filtres: FiltresAbsences, instant: Date): Promise<ListeAbsencesAdmin> {
  const toutes = await lireToutesAbsences(instant);
  const trie = (valeurs: string[]) => Array.from(new Set(valeurs)).sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
  return {
    absences: toutes.filter((a) => correspond(a, filtres)),
    options: {
      annees: trie(toutes.map((a) => a.anneeUniversitaire)).reverse(),
      semestres: trie(toutes.map((a) => a.semestre).filter((s) => s !== "—")),
      ressources: trie(toutes.map((a) => a.matiere)),
    },
  };
}

/* =====================================================================
 * Actions sur une absence
 * ===================================================================== */

const TEXTE_MAX = 1000;

interface LigneAbsenceVerrou extends RowDataPacket {
  appel_id: number;
  etudiant_id: string;
  type: StatutMarque;
  etat: EtatJustification | null;
  limite_justification: Date | null;
}

/** Change l'état d'une absence, avec un texte justificatif obligatoire. Repasser « en attente » relance un délai de 48 h. */
export async function changerEtatAbsence(
  absenceId: number,
  etat: EtatJustification,
  texte: string,
  admin: string,
  instant: Date,
): Promise<ResultatAdmin> {
  const motif = texte.trim();
  if (!motif) return { ok: false, erreur: "Le texte justificatif est obligatoire." };
  if (motif.length > TEXTE_MAX) return { ok: false, erreur: `Le texte ne doit pas dépasser ${TEXTE_MAX} caractères.` };

  return transaction(async (c) => {
    const [lignes] = await c.execute<LigneAbsenceVerrou[]>(
      "SELECT appel_id, etudiant_id, type, etat, limite_justification FROM absence WHERE id = ? FOR UPDATE",
      [absenceId],
    );
    const ligne = lignes[0];
    if (!ligne) return { ok: false, erreur: "Cette absence n'existe plus." };
    if (ligne.type !== "absent") return { ok: false, erreur: "Un retard n'a pas d'état de justification." };

    const avant = etatReel(ligne.etat, ligne.limite_justification, instant);
    if (etat === "en_attente") {
      await c.execute(
        `UPDATE absence SET etat = 'en_attente', limite_justification = ?, rappels_envoyes = 0,
                dernier_rappel_le = NULL, fin_delai_notifiee_le = NULL WHERE id = ?`,
        [new Date(instant.getTime() + DELAI_JUSTIFICATION_MS), absenceId],
      );
    } else {
      // Décision de l'administration : plus de rappel ni d'avis de fin de délai pour cette absence.
      await c.execute("UPDATE absence SET etat = ?, fin_delai_notifiee_le = COALESCE(fin_delai_notifiee_le, ?) WHERE id = ?", [
        etat,
        instant,
        absenceId,
      ]);
    }
    await c.execute(
      `INSERT INTO absence_action (absence_id, admin_email, action, etat_avant, etat_apres, texte, le)
       VALUES (?, ?, 'changement_etat', ?, ?, ?, ?)`,
      [absenceId, admin, avant, etat, motif, instant],
    );
    return { ok: true, message: "État de l'absence mis à jour." };
  });
}

/**
 * Supprime une absence SANS AUCUNE TRACE (cahier des charges) : la ligne, ses actions
 * d'administration et l'historique de cet étudiant dans cet appel.
 */
export async function supprimerAbsence(absenceId: number): Promise<ResultatAdmin> {
  return transaction(async (c) => {
    const [lignes] = await c.execute<LigneAbsenceVerrou[]>(
      "SELECT appel_id, etudiant_id, type, etat, limite_justification FROM absence WHERE id = ? FOR UPDATE",
      [absenceId],
    );
    const ligne = lignes[0];
    if (!ligne) return { ok: false, erreur: "Cette absence n'existe plus." };
    await c.execute("DELETE FROM absence_historique WHERE appel_id = ? AND etudiant_id = ?", [ligne.appel_id, ligne.etudiant_id]);
    await c.execute("DELETE FROM absence WHERE id = ?", [absenceId]); // absence_action supprimées en cascade
    return { ok: true, message: "Absence supprimée, sans trace conservée." };
  });
}

interface LigneIdAppel extends RowDataPacket {
  id: number;
}

/**
 * Ajoute une absence ou un retard à un étudiant d'une séance passée ou en cours, avec un texte obligatoire.
 * Si l'appel de cette séance n'existe pas (validé automatiquement « tous présents »), il est créé
 * au nom de l'enseignant de la séance.
 */
export async function ajouterAbsence(
  seanceId: string,
  etudiantId: string,
  type: StatutMarque,
  texte: string,
  admin: string,
  instant: Date,
): Promise<ResultatAdmin> {
  const motif = texte.trim();
  if (!motif) return { ok: false, erreur: "Le texte est obligatoire." };
  if (motif.length > TEXTE_MAX) return { ok: false, erreur: `Le texte ne doit pas dépasser ${TEXTE_MAX} caractères.` };

  const seance = await getSeance(seanceId);
  if (!seance || !seance.appelable) return { ok: false, erreur: "Ce cours n'existe pas ou ne donne pas lieu à un appel." };
  if (instant.getTime() < Date.parse(seance.debut) - MARGE_AVANT_DEBUT_MIN * MINUTE_MS) {
    return { ok: false, erreur: "Ce cours n'a pas encore commencé." };
  }
  const inscrits = await listeAppel(seance);
  const etudiant = inscrits.find((e) => e.id === etudiantId);
  if (!etudiant) return { ok: false, erreur: "Cet étudiant ne fait pas partie de ce cours." };

  return transaction(async (c) => {
    const [appels] = await c.execute<LigneIdAppel[]>("SELECT id FROM appel WHERE seance_uid = ? FOR UPDATE", [seance.id]);
    const appelId =
      appels[0]?.id ?? (await creerAppel(c, seance, seance.enseignantIds[0] ?? "administration", inscrits.length, instant, true));

    const [deja] = await c.execute<LigneIdAppel[]>("SELECT id FROM absence WHERE appel_id = ? AND etudiant_id = ?", [appelId, etudiant.id]);
    if (deja.length > 0) return { ok: false, erreur: `${etudiant.prenom} ${etudiant.nom} a déjà une absence ou un retard à ce cours.` };

    const absenceId = await ecrireAbsence(c, appelId, etudiant, type, instant);
    await c.execute("UPDATE appel SET modifie_le = ? WHERE id = ?", [instant, appelId]);
    await c.execute(
      `INSERT INTO absence_action (absence_id, admin_email, action, etat_avant, etat_apres, texte, le)
       VALUES (?, ?, 'ajout', NULL, ?, ?, ?)`,
      [absenceId, admin, type === "absent" ? "en_attente" : null, motif, instant],
    );
    return { ok: true, message: `${type === "absent" ? "Absence" : "Retard"} ajouté pour ${etudiant.prenom} ${etudiant.nom}.` };
  });
}

/* =====================================================================
 * Export CSV
 * ===================================================================== */

function celluleCsv(valeur: string): string {
  // Guillemets échappés ; une cellule qui commence par = + - @ est neutralisée (injection de formule dans Excel).
  const sure = /^[=+\-@]/.test(valeur) ? `'${valeur}` : valeur;
  return `"${sure.replace(/"/g, '""')}"`;
}

/** CSV des absences filtrées (séparateur « ; », encodage UTF-8 avec BOM pour Excel). Colonnes strictement nécessaires (RGPD). */
export async function csvAbsences(filtres: FiltresAbsences, instant: Date): Promise<string> {
  const { absences } = await listerAbsences(filtres, instant);
  const entete = ["Date du cours", "Année universitaire", "Semestre", "Ressource", "Salle", "Groupe", "Nom", "Prénom", "Type", "État", "Limite de justification"];
  const lignes = absences.map((a) =>
    [
      dateHeureParis(a.dateCours),
      a.anneeUniversitaire,
      a.semestre,
      a.matiere,
      a.salle,
      a.groupe,
      a.etudiantNom,
      a.etudiantPrenom,
      a.type === "absent" ? "Absence" : "Retard",
      a.etat ? libelleEtat(a.etat) : "",
      a.limiteJustification ? dateHeureParis(a.limiteJustification) : "",
    ]
      .map(celluleCsv)
      .join(";"),
  );
  return `﻿${[entete.map(celluleCsv).join(";"), ...lignes].join("\r\n")}\r\n`;
}

/* =====================================================================
 * Statistiques
 * ===================================================================== */

/** Absences d'une ligne de classement, par état. */
export interface Repartition {
  justifiee: number;
  enAttente: number;
  nonJustifiee: number;
  total: number;
}

export interface ClassementEtudiant extends Repartition {
  etudiantId: string;
  nom: string;
  prenom: string;
  groupe: string;
}

export interface ClassementRessource extends Repartition {
  matiere: string;
  /** Nombre de cours dont l'appel est enregistré */
  cours: number;
  /** Absences / (étudiants attendus sur ces cours), en % */
  taux: number;
}

export interface Statistiques {
  semestre: string | null;
  anneeUniversitaire: string | null;
  totalAbsences: number;
  repartition: Repartition;
  etudiants: ClassementEtudiant[];
  ressources: ClassementRessource[];
  options: { annees: string[]; semestres: string[] };
}

export type FiltreJustification = "toutes" | "justifiees" | "non_justifiees";

interface LigneAppelStat extends RowDataPacket {
  matiere: string;
  groupes: string;
  debut: Date;
  nb_etudiants: number;
}

function vide(): Repartition {
  return { justifiee: 0, enAttente: 0, nonJustifiee: 0, total: 0 };
}

function compter(r: Repartition, etat: EtatJustification | null): void {
  if (etat === "justifiee") r.justifiee++;
  else if (etat === "en_attente") r.enAttente++;
  else r.nonJustifiee++;
  r.total++;
}

const TAILLE_CLASSEMENT = 10;

/**
 * Classements d'un semestre : étudiants le plus souvent absents et ressources où l'on s'absente le plus.
 * Seules les absences comptent (pas les retards). `justification` restreint aux absences justifiées
 * ou non justifiées (en attente comprises) ; le classement se fait sur ce qui reste.
 */
export async function statistiques(
  semestreChoisi: string | undefined,
  annee: string | undefined,
  justification: FiltreJustification,
  instant: Date,
): Promise<Statistiques> {
  const toutes = (await lireToutesAbsences(instant)).filter((a) => a.type === "absent");
  const options = {
    annees: Array.from(new Set(toutes.map((a) => a.anneeUniversitaire))).sort().reverse(),
    semestres: Array.from(new Set(toutes.map((a) => a.semestre).filter((s) => s !== "—"))).sort((a, b) =>
      a.localeCompare(b, "fr", { numeric: true }),
    ),
  };

  const duSemestre = toutes.filter(
    (a) => (!semestreChoisi || a.semestre === semestreChoisi) && (!annee || a.anneeUniversitaire === annee),
  );
  const retenues = duSemestre.filter((a) =>
    justification === "justifiees" ? a.etat === "justifiee" : justification === "non_justifiees" ? a.etat !== "justifiee" : true,
  );

  const repartition = vide();
  const etudiants = new Map<string, ClassementEtudiant>();
  const ressources = new Map<string, ClassementRessource>();
  for (const a of retenues) {
    compter(repartition, a.etat);
    const e = etudiants.get(a.etudiantId) ?? { ...vide(), etudiantId: a.etudiantId, nom: a.etudiantNom, prenom: a.etudiantPrenom, groupe: a.groupe };
    compter(e, a.etat);
    etudiants.set(a.etudiantId, e);
    const r = ressources.get(a.matiere) ?? { ...vide(), matiere: a.matiere, cours: 0, taux: 0 };
    compter(r, a.etat);
    ressources.set(a.matiere, r);
  }

  // Taux d'absence par ressource : absences retenues / étudiants attendus sur les cours dont l'appel est enregistré.
  const [appels] = await base().execute<LigneAppelStat[]>("SELECT matiere, groupes, debut, nb_etudiants FROM appel");
  for (const ap of appels) {
    const date = ap.debut.toISOString();
    if (semestreChoisi && semestre(ap.matiere, ap.groupes.split(",")[0] ?? "", date) !== semestreChoisi) continue;
    if (annee && anneeUniversitaire(date) !== annee) continue;
    const r = ressources.get(ap.matiere);
    if (!r) continue;
    r.cours++;
    r.taux += ap.nb_etudiants; // cumul des étudiants attendus, converti en % plus bas
  }
  for (const r of ressources.values()) r.taux = r.taux > 0 ? Math.round((r.total / r.taux) * 1000) / 10 : 0;

  const parTotal = <T extends Repartition>(a: T, b: T) => b.total - a.total || b.nonJustifiee - a.nonJustifiee;
  return {
    semestre: semestreChoisi ?? null,
    anneeUniversitaire: annee ?? null,
    totalAbsences: retenues.length,
    repartition,
    etudiants: Array.from(etudiants.values()).sort(parTotal).slice(0, TAILLE_CLASSEMENT),
    ressources: Array.from(ressources.values()).sort(parTotal).slice(0, TAILLE_CLASSEMENT),
    options,
  };
}

/* =====================================================================
 * Réglages
 * ===================================================================== */

export const INTERVALLE_RAPPEL_DEFAUT_H = 12;
export const INTERVALLE_RAPPEL_MIN_H = 1;
export const INTERVALLE_RAPPEL_MAX_H = 48;

interface LigneParametre extends RowDataPacket {
  valeur: string;
  modifie_le: Date;
  modifie_par: string | null;
}

export interface ReglageRappels {
  intervalleHeures: number;
  modifieLe: string | null;
  modifiePar: string | null;
}

export async function reglageRappels(): Promise<ReglageRappels> {
  const [lignes] = await base().execute<LigneParametre[]>(
    "SELECT valeur, modifie_le, modifie_par FROM parametre WHERE cle = 'intervalle_rappel_heures'",
  );
  const valeur = Number(lignes[0]?.valeur);
  return {
    intervalleHeures:
      Number.isInteger(valeur) && valeur >= INTERVALLE_RAPPEL_MIN_H && valeur <= INTERVALLE_RAPPEL_MAX_H ? valeur : INTERVALLE_RAPPEL_DEFAUT_H,
    modifieLe: lignes[0]?.modifie_le.toISOString() ?? null,
    modifiePar: lignes[0]?.modifie_par ?? null,
  };
}

export async function definirIntervalleRappel(heures: number, admin: string, instant: Date): Promise<ResultatAdmin> {
  if (!Number.isInteger(heures) || heures < INTERVALLE_RAPPEL_MIN_H || heures > INTERVALLE_RAPPEL_MAX_H) {
    return { ok: false, erreur: `L'intervalle doit être un nombre entier d'heures entre ${INTERVALLE_RAPPEL_MIN_H} et ${INTERVALLE_RAPPEL_MAX_H}.` };
  }
  await base().execute(
    `INSERT INTO parametre (cle, valeur, modifie_le, modifie_par) VALUES ('intervalle_rappel_heures', ?, ?, ?)
     ON DUPLICATE KEY UPDATE valeur = VALUES(valeur), modifie_le = VALUES(modifie_le), modifie_par = VALUES(modifie_par)`,
    [String(heures), instant, admin],
  );
  return { ok: true, message: `Un rappel sera envoyé toutes les ${heures} h pendant le délai de justification.` };
}

/* =====================================================================
 * Rappels (requêtes utilisées par server/rappels.ts)
 * ===================================================================== */

export interface AbsenceARelancer {
  id: number;
  nom: string;
  prenom: string;
  matiere: string;
  dateCours: string;
  limite: string;
}

interface LigneRelance extends RowDataPacket {
  id: number;
  etudiant_nom: string;
  etudiant_prenom: string;
  matiere: string;
  date_cours: Date;
  limite_justification: Date;
}

function versRelance(l: LigneRelance): AbsenceARelancer {
  return {
    id: l.id,
    nom: l.etudiant_nom,
    prenom: l.etudiant_prenom,
    matiere: l.matiere,
    dateCours: l.date_cours.toISOString(),
    limite: l.limite_justification.toISOString(),
  };
}

/** Absences en attente dont le délai court encore et dont le dernier rappel date d'au moins `intervalleH` heures. */
export async function absencesARappeler(instant: Date, intervalleH: number): Promise<AbsenceARelancer[]> {
  const [lignes] = await base().execute<LigneRelance[]>(
    `SELECT id, etudiant_nom, etudiant_prenom, matiere, date_cours, limite_justification FROM absence
     WHERE type = 'absent' AND etat = 'en_attente' AND limite_justification > ?
       AND (dernier_rappel_le IS NULL OR dernier_rappel_le <= ?)`,
    [instant, new Date(instant.getTime() - intervalleH * 60 * MINUTE_MS)],
  );
  return lignes.map(versRelance);
}

/** Absences en attente dont le délai de 48 h vient de passer (avis de fin de délai pas encore envoyé). */
export async function absencesExpirees(instant: Date): Promise<AbsenceARelancer[]> {
  const [lignes] = await base().execute<LigneRelance[]>(
    `SELECT id, etudiant_nom, etudiant_prenom, matiere, date_cours, limite_justification FROM absence
     WHERE type = 'absent' AND etat = 'en_attente' AND limite_justification <= ? AND fin_delai_notifiee_le IS NULL`,
    [instant],
  );
  return lignes.map(versRelance);
}

/** Note l'envoi d'un rappel, seulement si l'absence est toujours en attente (l'admin a pu la justifier entre-temps). */
export async function noterRappel(absenceId: number, instant: Date): Promise<boolean> {
  const [r] = await base().execute<ResultSetHeader>(
    `UPDATE absence SET rappels_envoyes = rappels_envoyes + 1, dernier_rappel_le = ?
     WHERE id = ? AND etat = 'en_attente'`,
    [instant, absenceId],
  );
  return r.affectedRows > 0;
}

/** Passe l'absence en « non justifiée » et note l'avis de fin de délai. */
export async function noterFinDelai(absenceId: number, instant: Date): Promise<boolean> {
  const [r] = await base().execute<ResultSetHeader>(
    `UPDATE absence SET etat = 'non_justifiee', fin_delai_notifiee_le = ?
     WHERE id = ? AND etat = 'en_attente' AND fin_delai_notifiee_le IS NULL`,
    [instant, absenceId],
  );
  return r.affectedRows > 0;
}

interface LigneVerrou extends RowDataPacket {
  verrou: number | null;
}

/**
 * Exécute `travail` seulement si aucun autre serveur ne traite déjà les rappels (verrou MySQL nommé),
 * pour ne jamais envoyer deux fois le même mail. Renvoie null si le verrou est pris.
 */
export async function avecVerrouRappels<T>(travail: () => Promise<T>): Promise<T | null> {
  const connexion = await base().getConnection();
  try {
    const [lignes] = await connexion.query<LigneVerrou[]>("SELECT GET_LOCK('presences-rappels', 0) AS verrou");
    if (lignes[0]?.verrou !== 1) return null;
    try {
      return await travail();
    } finally {
      await connexion.query("SELECT RELEASE_LOCK('presences-rappels')");
    }
  } finally {
    connexion.release();
  }
}

/** Nombre d'absences par état de justification, pour la page des rappels. */
export async function compteurRappels(instant: Date): Promise<{ enAttente: number; rappelsEnvoyes: number }> {
  const [lignes] = await base().execute<(RowDataPacket & { en_attente: number; rappels: number | null })[]>(
    `SELECT COUNT(*) AS en_attente, SUM(rappels_envoyes) AS rappels FROM absence
     WHERE type = 'absent' AND etat = 'en_attente' AND limite_justification > ?`,
    [instant],
  );
  return { enAttente: Number(lignes[0]?.en_attente ?? 0), rappelsEnvoyes: Number(lignes[0]?.rappels ?? 0) };
}
