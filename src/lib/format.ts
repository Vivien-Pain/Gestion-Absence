import type { Etudiant, Seance } from "./types";

const formatJourLong = new Intl.DateTimeFormat("fr-FR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

const formatJourCourt = new Intl.DateTimeFormat("fr-FR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function versDate(jour: string): Date {
  return new Date(`${jour}T00:00:00Z`);
}

function majuscule(texte: string): string {
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

/** « Mardi 17 novembre » */
export function jourLong(jour: string): string {
  return majuscule(formatJourLong.format(versDate(jour)));
}

/** « Mar. 17 nov. » */
export function jourCourt(jour: string): string {
  return majuscule(formatJourCourt.format(versDate(jour)));
}

/** « 1 absent », « 2 absents » */
export function pluriel(n: number, mot: string): string {
  return `${n} ${mot}${n > 1 ? "s" : ""}`;
}

export function nomComplet(etudiant: Etudiant): string {
  return `${etudiant.prenom} ${etudiant.nom}`;
}

export function initiales(etudiant: Etudiant): string {
  return `${etudiant.prenom.charAt(0)}${etudiant.nom.charAt(0)}`.toUpperCase();
}

export function horaire(seance: Seance): string {
  return `${seance.debut} – ${seance.fin}`;
}
