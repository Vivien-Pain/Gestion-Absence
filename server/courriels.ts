import "server-only";
import nodemailer from "nodemailer";
import type { EspaceConnexion } from "@/types";

/*
 * MODULE COURRIELS — envoi SMTP (Mailpit en local : rien ne part sur Internet).
 *   - lien de connexion (enseignant ou admin) ;
 *   - rappels de justification aux étudiants, puis avis de fin de délai.
 */

const local = process.env.NODE_ENV !== "production";

function transporteurSMTP() {
  const host = process.env.SMTP_HOST ?? (local ? "127.0.0.1" : undefined);
  const port = Number(process.env.SMTP_PORT ?? (local ? "1025" : ""));
  const utilisateur = process.env.SMTP_USER;
  const motDePasse = process.env.SMTP_PASSWORD;

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Configuration SMTP invalide : vérifiez SMTP_HOST et SMTP_PORT.");
  }
  if (Boolean(utilisateur) !== Boolean(motDePasse)) {
    throw new Error("SMTP_USER et SMTP_PASSWORD doivent être renseignés ensemble.");
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true",
    ...(utilisateur && motDePasse ? { auth: { user: utilisateur, pass: motDePasse } } : {}),
  });
}

function expediteur(): string {
  const valeur = process.env.SMTP_FROM ?? (local ? "Présences <no-reply@presences.test>" : undefined);
  if (!valeur) throw new Error("Configuration SMTP invalide : SMTP_FROM est obligatoire hors développement local.");
  return valeur;
}

/** Échappe un texte inséré dans le HTML d'un e-mail. */
function html(texte: string): string {
  return texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export async function envoyerLienConnexion(email: string, lien: string, espace: EspaceConnexion): Promise<void> {
  const nom = espace === "admin" ? "l'administration de Présences" : "Présences";
  await transporteurSMTP().sendMail({
    from: expediteur(),
    to: email,
    subject: espace === "admin" ? "Votre lien de connexion à l'administration Présences" : "Votre lien de connexion à Présences",
    text: `Ouvrez ce lien pour vous connecter à ${nom} : ${lien}\n\nCe lien est à usage unique et expire dans 15 minutes.`,
    html: `<p>Ouvrez ce lien pour vous connecter à ${nom} :</p><p><a href="${lien}">Me connecter</a></p><p>Ce lien est à usage unique et expire dans 15 minutes.</p>`,
  });
}

/**
 * Les adresses des étudiants sont calculées (prenom.nom@domaine) : en développement, on refuse
 * d'envoyer un rappel ailleurs que vers un SMTP local (Mailpit), pour ne jamais écrire à un vrai étudiant.
 */
export function rappelsEtudiantsAutorises(): boolean {
  if (!local) return true;
  const host = process.env.SMTP_HOST ?? "127.0.0.1";
  return ["127.0.0.1", "localhost", "::1", "mailpit"].includes(host);
}

interface CoursAbsence {
  prenom: string;
  matiere: string;
  /** « 17/11/2026 08:30 » */
  date: string;
  /** « 19/11/2026 08:30 » */
  limite: string;
}

export async function envoyerRappelJustification(email: string, cours: CoursAbsence): Promise<void> {
  const texte =
    `Bonjour ${cours.prenom},\n\n` +
    `Vous avez été noté(e) absent(e) au cours ${cours.matiere} du ${cours.date}.\n` +
    `Vous avez jusqu'au ${cours.limite} pour transmettre un justificatif au secrétariat.\n\n` +
    `Passé ce délai, l'absence ne pourra plus être justifiée.`;
  await transporteurSMTP().sendMail({
    from: expediteur(),
    to: email,
    subject: `Absence à justifier : ${cours.matiere} du ${cours.date}`,
    text: texte,
    html: `<p>Bonjour ${html(cours.prenom)},</p><p>Vous avez été noté(e) absent(e) au cours <strong>${html(cours.matiere)}</strong> du ${html(cours.date)}.</p><p>Vous avez jusqu'au <strong>${html(cours.limite)}</strong> pour transmettre un justificatif au secrétariat.</p><p>Passé ce délai, l'absence ne pourra plus être justifiée.</p>`,
  });
}

export async function envoyerFinDelaiJustification(email: string, cours: CoursAbsence): Promise<void> {
  const texte =
    `Bonjour ${cours.prenom},\n\n` +
    `Le délai de justification de votre absence au cours ${cours.matiere} du ${cours.date} est dépassé.\n` +
    `Cette absence n'est plus justifiable et reste comptée comme non justifiée.`;
  await transporteurSMTP().sendMail({
    from: expediteur(),
    to: email,
    subject: `Absence non justifiée : ${cours.matiere} du ${cours.date}`,
    text: texte,
    html: `<p>Bonjour ${html(cours.prenom)},</p><p>Le délai de justification de votre absence au cours <strong>${html(cours.matiere)}</strong> du ${html(cours.date)} est dépassé.</p><p>Cette absence n'est plus justifiable et reste comptée comme non justifiée.</p>`,
  });
}
