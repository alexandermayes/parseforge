/**
 * One value as a bar. Blue is always the raider and grey is always who they are
 * compared with, in every chart on the site.
 */
export default function ComparisonBar({
  percent,
  kind,
  className = "h-2",
}: {
  percent: number;
  kind: "you" | "them" | "missing";
  className?: string;
}) {
  const fill = {
    you: "bg-status-info",
    them: "bg-muted-foreground/60",
    missing: "bg-status-bad",
  }[kind];
  return (
    <div aria-hidden className={`w-full overflow-hidden rounded-full bg-surface-3 ${className}`}>
      <div className={`h-full rounded-full ${fill}`} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
    </div>
  );
}

export function ComparisonLegend({ them }: { them: string }) {
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="h-2 w-4 rounded-full bg-status-info" /> You
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="h-2 w-4 rounded-full bg-muted-foreground/60" /> {them}
      </span>
    </p>
  );
}
