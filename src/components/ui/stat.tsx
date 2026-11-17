import { cn } from "@/lib/cn";

type Tone = "neutral" | "absent" | "retard";

const tones: Record<Tone, { box: string; value: string }> = {
  neutral: { box: "bg-background", value: "text-ink" },
  absent: { box: "bg-absent-soft", value: "text-absent" },
  retard: { box: "bg-retard-soft", value: "text-retard" },
};

interface StatProps {
  value: number;
  label: string;
  tone?: Tone;
}

export function Stat({ value, label, tone = "neutral" }: StatProps) {
  return (
    <div className={cn("flex flex-col gap-1 rounded-xl p-4", tones[tone].box)}>
      <span className={cn("text-3xl font-bold tabular-nums", tones[tone].value)}>{value}</span>
      <span className="text-sm text-ink-muted">{label}</span>
    </div>
  );
}
