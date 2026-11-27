import { SessionItem } from "@/components/seances/session-item";
import type { DonneesEcranAppel } from "@/server/services/ecrans";
import { AttendanceSheet } from "./attendance-sheet";
import { CourseCard } from "./course-card";

/** Écran de saisie : une colonne sur mobile, colonne « Ce jour-là » en plus sur ordinateur. */
export function AppelScreen({ vue, vuesDuJour, etudiants, photos, appel, verrouille, autoValide }: DonneesEcranAppel) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 pt-4 md:px-6 md:pt-6">
      <aside className="hidden w-72 shrink-0 flex-col gap-2 lg:flex">
        <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">Ce jour-là</h2>
        {vuesDuJour.map((v) => (
          <SessionItem key={v.seance.id} vue={v} variant="compact" />
        ))}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <CourseCard vue={vue} total={etudiants.length} />
        <AttendanceSheet
          key={appel?.modifieLe ?? appel?.valideLe ?? "nouveau"}
          seanceId={vue.seance.id}
          etudiants={etudiants}
          photos={photos}
          marquesInitiales={appel?.marques ?? {}}
          appelExistant={Boolean(appel) || autoValide}
          verrouille={verrouille}
          autoValide={autoValide}
        />
      </div>
    </main>
  );
}