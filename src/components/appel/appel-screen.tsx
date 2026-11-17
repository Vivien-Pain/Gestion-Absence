import { AppHeader } from "@/components/layout/app-header";
import { SessionItem } from "@/components/seance/session-item";
import { AUJOURDHUI, getEtudiants, getMarques, getSeancesDuJour, intervenantConnecte } from "@/lib/mock-data";
import type { Seance } from "@/lib/types";
import { AttendanceSheet } from "./attendance-sheet";
import { CourseCard } from "./course-card";

/** Écran de saisie complet : responsive mobile (une colonne) et ordinateur (colonne « Aujourd'hui »). */
export function AppelScreen({ seance }: { seance: Seance }) {
  const etudiants = getEtudiants(seance.id);
  const duJour = getSeancesDuJour(seance.jour);

  return (
    <>
      <AppHeader intervenant={intervenantConnecte} jour={AUJOURDHUI} />
      <main className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 pt-4 md:px-6 md:pt-6">
        <aside className="hidden w-72 shrink-0 flex-col gap-2 lg:flex">
          <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">Ce jour-là</h2>
          {duJour.map((s) => (
            <SessionItem key={s.id} seance={s} variant="compact" />
          ))}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <CourseCard seance={seance} total={etudiants.length} />
          <AttendanceSheet seance={seance} etudiants={etudiants} marquesInitiales={getMarques(seance.id)} />
        </div>
      </main>
    </>
  );
}
