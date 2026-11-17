import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Tone = "default" | "muted" | "sunken" | "deep" | "warning";

const tones: Record<Tone, string> = {
  default: "border border-line bg-surface",
  muted: "border border-line bg-surface-muted",
  sunken: "bg-surface-sunken",
  deep: "bg-primary-deep text-on-primary-deep",
  warning: "border border-absent-line bg-absent-soft",
};

type CardProps = ComponentProps<"div"> & { tone?: Tone };

export function Card({ tone = "default", className, ...props }: CardProps) {
  return <div className={cn("rounded-2xl p-4 md:p-5", tones[tone], className)} {...props} />;
}
