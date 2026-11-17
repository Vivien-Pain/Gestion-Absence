import { AppelScreen } from "@/components/appel/appel-screen";
import { getSeanceEnCours } from "@/lib/mock-data";

/** Accueil : on arrive directement sur l'appel du cours en cours. */
export default function HomePage() {
  return <AppelScreen seance={getSeanceEnCours()} />;
}
