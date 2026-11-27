import { SessionItem } from "@/components/seances/session-item";
import { Search } from "lucide-react";
import { Button, Card, TextField } from "@/components/ui";
import type { SeanceVue } from "@/types";

interface ReplacementSearchProps {
  recherche: string;
  /** null tant qu'aucune recherche n'a été faite */
  resultats: SeanceVue[] | null;
  jour: string;
}

/** Recherche d'une séance en cours (groupe, salle ou matière) pour faire l'appel d'un collègue. */
export function ReplacementSearch({ recherche, resultats, jour }: ReplacementSearchProps) {
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-bold">Je remplace un collègue</h2>
      <form action="/dashboard/cours" className="flex flex-col gap-3">
        <input type="hidden" name="jour" value={jour} />
        <TextField
          id="remplacement"
          name="q"
          label="Groupe, salle ou matière"
          type="search"
          placeholder="ex. BUT2-G3, R04, R3.12…"
          icon={<Search className="size-5" />}
          defaultValue={recherche}
          hint="Seuls les cours qui ont lieu maintenant sont proposés."
        />
        <Button type="submit" variant="secondary">
          Rechercher
        </Button>
      </form>
      {resultats !== null &&
        (resultats.length === 0 ? (
          <p className="text-sm text-ink-muted">Aucun cours en ce moment pour « {recherche} ».</p>
        ) : (
          <div className="flex flex-col gap-2">
            {resultats.map((v) => (
              <SessionItem key={v.seance.id} vue={v} variant="compact" />
            ))}
          </div>
        ))}
    </Card>
  );
}
