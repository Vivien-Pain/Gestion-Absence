import { cn } from "@/lib/cn";
import type { Statut } from "@/lib/types";

const tones: Record<Statut, string> = {
  present: "bg-avatar text-ink-muted",
  absent: "bg-absent text-white",
  retard: "bg-retard text-white",
};

interface AvatarProps {
  initiales: string;
  statut?: Statut;
  className?: string;
}

export function Avatar({ initiales, statut = "present", className }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors",
        tones[statut],
        className,
      )}
    >
      {initiales}
    </span>
  );
}
