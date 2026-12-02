import "server-only";
import nodemailer from "nodemailer";

function transporteurSMTP() {
  const local = process.env.NODE_ENV !== "production";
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

export async function envoyerLienConnexion(email: string, lien: string): Promise<void> {
  const local = process.env.NODE_ENV !== "production";
  const expediteur = process.env.SMTP_FROM ?? (local ? "Présences <no-reply@presences.test>" : undefined);
  if (!expediteur) {
    throw new Error("Configuration SMTP invalide : SMTP_FROM est obligatoire hors développement local.");
  }

  await transporteurSMTP().sendMail({
    from: expediteur,
    to: email,
    subject: "Votre lien de connexion à Présences",
    text: `Ouvrez ce lien pour vous connecter à Présences : ${lien}\n\nCe lien est à usage unique et expire dans 15 minutes.`,
    html: `<p>Ouvrez ce lien pour vous connecter à Présences :</p><p><a href="${lien}">Me connecter</a></p><p>Ce lien est à usage unique et expire dans 15 minutes.</p>`,
  });
}
