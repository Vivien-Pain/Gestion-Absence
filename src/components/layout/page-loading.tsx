/** Affiché pendant le chargement d'une page qui dépend de l'heure ou de l'enseignant connecté. */
export function PageLoading() {
  return (
    <div className="flex flex-1 flex-col" aria-busy="true" aria-live="polite">
      <div className="h-17 border-b border-line bg-surface" />
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 pt-4 md:px-6 md:pt-6">
        <div className="h-28 rounded-2xl bg-surface-sunken" />
        <div className="h-16 rounded-xl bg-surface-sunken" />
        <div className="h-16 rounded-xl bg-surface-sunken" />
        <span className="sr-only">Chargement…</span>
      </div>
    </div>
  );
}
