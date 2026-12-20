import { useId } from "react";
import { cn } from "@/lib/utils";

/** ParseForge's hammer, struck from the same metal as a gold grade. Decoration. */
export default function ForgeHammer({ className }: { className?: string }) {
  const headId = useId();
  const shaftId = useId();
  const metal = (id: string, name: "forge" | "silver") => (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" style={{ stopColor: `var(--${name}-hi)` }} />
      <stop offset="0.45" style={{ stopColor: `var(--${name}-mid)` }} />
      <stop offset="1" style={{ stopColor: `var(--${name}-lo)` }} />
    </linearGradient>
  );

  return (
    <svg aria-hidden viewBox="0 0 140 140" className={cn("metal-gold", className)}>
      <defs>
        {metal(headId, "forge")}
        {metal(shaftId, "silver")}
      </defs>
      <g transform="rotate(-38 70 70)" strokeWidth={2}>
        <rect x={66} y={56} width={16} height={78} rx={5} style={{ fill: "var(--metal-side)" }} />
        <rect
          x={60}
          y={52}
          width={16}
          height={78}
          rx={5}
          style={{ fill: `url(#${shaftId})`, stroke: "var(--silver-hi)" }}
        />
        <rect x={26} y={20} width={96} height={46} rx={8} style={{ fill: "var(--metal-side)" }} />
        <rect
          x={18}
          y={12}
          width={96}
          height={46}
          rx={8}
          style={{ fill: `url(#${headId})`, stroke: "var(--forge-hi)" }}
        />
      </g>
    </svg>
  );
}
