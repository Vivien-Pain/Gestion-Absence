import Image from "next/image";
import { cn } from "@/lib/cn";
import type { Statut } from "@/types";

const tones: Record<Statut, string> = {
  present: "bg-avatar text-ink-muted",
  absent: "bg-absent text-white",
  retard: "bg-retard text-white",
};

/** Avec une photo, le statut est rappelé par un contour coloré. */
const contours: Record<Statut, string> = {
  present: "ring-line",
  absent: "ring-absent",
  retard: "ring-retard",
};

const tailles = {
  md: "size-8 text-xs",
  lg: "size-11 text-sm",
};

interface AvatarProps {
  initiales: string;
  /** URL de la photo ; sans photo, les initiales sont affichées. */
  photo?: string;
  statut?: Statut;
  size?: keyof typeof tailles;
  className?: string;
}

export function Avatar({ initiales, photo, statut = "present", size = "md", className }: AvatarProps) {
  if (photo) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex shrink-0 overflow-hidden rounded-full bg-avatar ring-2 transition-colors",
          tailles[size],
          contours[statut],
          className,
        )}
      >
        {/* Photo servie par une route protégée : pas d'optimisation (elle ne transmettrait pas la session). */}
        <Image src={photo} alt="" fill sizes="44px" unoptimized className="object-cover" />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold transition-colors",
        tailles[size],
        tones[statut],
        className,
      )}
    >
      {initiales}
    </span>
  );
}
