import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** A check, a cross, or a dash when the game has no such thing to check. */
export default function StatusMark({
  value,
  label,
  className = "size-4",
}: {
  value: boolean | null;
  label: string;
  className?: string;
}) {
  const text = `${label}: ${value === null ? "doesn't apply" : value ? "yes" : "no"}`;
  const Icon = value ? Check : X;
  return (
    <span className="inline-flex" title={text}>
      {value === null ? (
        <span aria-hidden className="text-muted-foreground">—</span>
      ) : (
        <Icon aria-hidden className={cn(className, value ? "text-muted-foreground" : "text-status-bad")} />
      )}
      <span className="sr-only">{text}</span>
    </span>
  );
}
