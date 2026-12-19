"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { Menu, MessageCircle } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import DiscordCta, { DiscordLink } from "./DiscordCta";
import HowItWorksDialog from "./HowItWorksDialog";
import ThemeToggle from "./ThemeToggle";

// Site-wide links, so each game page has a crawlable path from everywhere.
// They stay in the HTML on phones too, where CSS swaps them for the menu.
const LINKS = [
  { href: "/wow-forever", label: "WoW Forever" },
  { href: "/tbc-audit", label: "TBC Audit" },
  { href: "/guides", label: "Guides" },
];

const ITEM =
  "inline-flex h-9 items-center rounded-md px-3 text-sm transition-colors hover:text-foreground";

export default function Navbar() {
  const pathname = usePathname() ?? "/";
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);
  const menuRef = useRef<HTMLButtonElement>(null);
  const howItWorksRef = useRef<HTMLButtonElement>(null);

  const links = pathname === "/" ? LINKS : [{ href: "/", label: "New report" }, ...LINKS];
  const isCurrent = (href: string) =>
    href !== "/" && (pathname === href || pathname.startsWith(`${href}/`));

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background">
      <nav
        aria-label="Main"
        className="mx-auto flex h-(--header-height) max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8"
      >
        <Link href="/" className="-ml-1 flex h-11 items-center gap-2 px-1">
          <Image src="/logo.png" alt="" width={20} height={20} />
          <span className="text-lg font-semibold tracking-tight text-gold-from">ParseForge</span>
        </Link>

        <div className="flex items-center gap-1">
          <div className="hidden items-center md:flex">
            {links.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                aria-current={isCurrent(href) ? "page" : undefined}
                className={cn(
                  ITEM,
                  isCurrent(href) ? "font-medium text-foreground" : "text-muted-foreground",
                )}
              >
                {label}
              </Link>
            ))}
            <button
              ref={howItWorksRef}
              type="button"
              className={cn(ITEM, "text-muted-foreground")}
              onClick={() => setHowItWorksOpen(true)}
            >
              How it works
            </button>
            <DiscordCta placement="nav" className={cn(ITEM, "gap-1.5 text-muted-foreground")} />
          </div>

          <ThemeToggle />

          {/* Non-modal: opening the dialog from a modal menu leaves the page
              unclickable once both close. */}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                ref={menuRef}
                variant="ghost"
                size="icon"
                className="-mr-2 size-11 md:hidden"
                aria-label="Menu"
              >
                <Menu aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {links.map(({ href, label }) => (
                <DropdownMenuItem key={href} asChild className="min-h-11">
                  <Link href={href} aria-current={isCurrent(href) ? "page" : undefined}>
                    {label}
                  </Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-11" onSelect={() => setHowItWorksOpen(true)}>
                How it works
              </DropdownMenuItem>
              <DropdownMenuItem asChild className="min-h-11">
                <DiscordLink placement="nav">
                  <MessageCircle aria-hidden />
                  Discord
                </DiscordLink>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </nav>
      <HowItWorksDialog
        open={howItWorksOpen}
        onOpenChange={setHowItWorksOpen}
        onCloseAutoFocus={(event) => {
          // The menu item that opened this is gone by now, so hand focus back
          // to whichever opener is on screen.
          const opener = [howItWorksRef, menuRef].find((ref) => ref.current?.offsetParent);
          if (!opener) return;
          event.preventDefault();
          opener.current?.focus();
        }}
      />
    </header>
  );
}
