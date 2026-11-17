import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">Page introuvable</h1>
      <p className="text-ink-muted">Ce cours n&apos;existe pas ou n&apos;est plus dans le planning.</p>
      <ButtonLink href="/dashboard">Retour à l&apos;appel en cours</ButtonLink>
    </main>
  );
}
