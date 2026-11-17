import { Card, SearchIcon, TextField } from "@/components/ui";

export function ReplacementSearch() {
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-bold">Je remplace un collègue</h2>
      <TextField
        id="remplacement"
        label="Cherchez le groupe ou la salle"
        type="search"
        placeholder="ex. TP3, B204…"
        icon={<SearchIcon />}
        hint="Seuls les cours qui ont lieu maintenant sont proposés."
      />
    </Card>
  );
}
