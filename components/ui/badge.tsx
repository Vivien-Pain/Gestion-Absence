import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type BadgeTone = "neutral" | "primary" | "success" | "absent" | "retard" | "warning";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-neutral-soft text-ink-muted",
  primary: "bg-primary text-white",
  success: "bg-success-soft text-success",
  absent: "bg-absent text-white",
  retard: "bg-retard text-white",
  warning: "bg-absent-soft text-primary-hover",
};

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = "neutral", children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
