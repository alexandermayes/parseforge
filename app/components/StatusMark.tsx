import { Check, X } from "lucide-react";

/** A check, a cross, or a dash when the game has no such thing to check. */
export default function StatusMark({
  value,
  label,
  className = "w-4 h-4",
}: {
  value: boolean | null;
  label: string;
  className?: string;
}) {
  if (value === null) {
    return (
      <span className="text-muted-foreground/50" title={`${label}: does not apply`}>
        —
      </span>
    );
  }
  const Icon = value ? Check : X;
  return (
    <span className="inline-flex" title={`${label}: ${value ? "yes" : "no"}`}>
      <Icon aria-hidden className={`${className} ${value ? "text-status-good" : "text-status-bad"}`} />
      <span className="sr-only">
        {label}: {value ? "yes" : "no"}
      </span>
    </span>
  );
}
