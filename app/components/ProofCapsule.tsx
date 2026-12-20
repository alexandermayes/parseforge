import Link from "next/link";
import GameSlot from "./GameSlot";

/** The line above a poster heading: what it works with, each a way in. */
export default function ProofCapsule({
  label,
  items,
}: {
  /** Names the list for a screen reader. */
  label: string;
  items: readonly { href: string; icon: string; text: string }[];
}) {
  return (
    <nav aria-label={label} className="w-fit rounded-full border border-border px-0.5 sm:px-2">
      <ul className="flex">
        {items.map(({ href, icon, text }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-11 items-center gap-1.5 rounded-full px-1.5 text-sm font-medium whitespace-nowrap underline-offset-4 hover:underline sm:gap-2 sm:px-3"
            >
              <GameSlot icon={icon} size="sm" className="max-sm:[--slot:1.25rem]" />
              {text}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
