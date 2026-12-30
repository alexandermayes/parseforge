import { cn } from "@/lib/utils";

const signed = (n: number) =>
  `${n > 0 ? "+" : n < 0 ? "\u2212" : ""}${Math.abs(Math.round(n)).toLocaleString("en-US")}`;

/** Change since the last report, coloured by whether it is an improvement. */
export default function Delta({ value, suffix = "" }: { value: number; suffix?: string }) {
  if (value === 0) return null;
  return (
    <span className={cn("font-medium", value > 0 ? "text-status-good" : "text-status-bad")}>
      {signed(value)}
      {suffix}
    </span>
  );
}
