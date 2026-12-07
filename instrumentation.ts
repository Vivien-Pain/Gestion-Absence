/**
 * Lancé une fois au démarrage du serveur Next.js : démarre la tâche des rappels de justification
 * (server/rappels.ts). Uniquement dans le runtime Node.js (pas en Edge, pas pendant le build).
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { demarrerTacheRappels } = await import("@/server/rappels");
  demarrerTacheRappels();
}
