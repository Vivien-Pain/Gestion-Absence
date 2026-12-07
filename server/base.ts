import "server-only";
import mysql, { type Pool, type PoolConnection } from "mysql2/promise";

export type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";

/*
 * BASE — la connexion MySQL (seul fichier qui importe mysql2).
 *
 * Les requêtes SQL sont écrites dans les modules qui possèdent les données :
 *   - server/absences.ts       : appels, absences, connexion (liens et appareils) ;
 *   - server/administration.ts : partie administration (liste, états, comptes, réglages).
 * Toutes les requêtes sont paramétrées (« ? »), toutes les dates sont en UTC.
 */

// Un seul pool par processus. Il est gardé sur globalThis pour survivre au rechargement à chaud
// en développement (sinon chaque modification de fichier ouvrirait de nouvelles connexions).
const globalPourPool = globalThis as typeof globalThis & { poolPresences?: Pool };

export function base(): Pool {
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

/** Exécute `travail` dans une transaction : tout est validé, ou tout est annulé en cas d'erreur. */
export async function transaction<T>(travail: (connexion: PoolConnection) => Promise<T>): Promise<T> {
  const connexion = await base().getConnection();
  try {
    await connexion.beginTransaction();
    const resultat = await travail(connexion);
    await connexion.commit();
    return resultat;
  } catch (erreur) {
    await connexion.rollback();
    throw erreur;
  } finally {
    connexion.release();
  }
}
