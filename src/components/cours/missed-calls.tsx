import { ButtonLink, Card } from "@/components/ui";
import { jourCourt, pluriel } from "@/lib/format";
import type { Seance } from "@/lib/types";

export function MissedCalls({ seances }: { seances: Seance[] }) {
  if (seances.length === 0) return null;

  return (
    <Card tone="warning" className="flex flex-col gap-3">
      <h2 className="font-bold text-primary-hover">{pluriel(seances.length, "appel")} non {seances.length > 1 ? "faits" : "fait"}</h2>
      <ul className="flex flex-col gap-3">
        {seances.map((s) => (
          <li key={s.id} className="flex flex-col gap-2">
            <p className="text-sm text-ink-soft">
              {jourCourt(s.jour)} · {s.debut} · {s.code} {s.groupe}
            </p>
            <ButtonLink href={`/appel/${s.id}`} className="w-fit">
              Faire l&apos;appel
            </ButtonLink>
          </li>
        ))}
      </ul>
    </Card>
  );
}
