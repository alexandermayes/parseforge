"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import HowItWorksDialog from "./HowItWorksDialog";
import ThemeToggle from "./ThemeToggle";

// Site-wide links, so each game page has a crawlable path from everywhere.
// They stay in the HTML on phones too, where CSS swaps them for the menu.
const LINKS = [
  { href: "/wow-forever", label: "WoW Forever" },
  { href: "/tbc-audit", label: "TBC Audit" },
  { href: "/guides", label: "Guides" },
];

export default function Navbar() {
  const pathname = usePathname() ?? "/";
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);

  const links = pathname === "/" ? LINKS : [{ href: "/", label: "New Report" }, ...LINKS];
  const isCurrent = (href: string) =>
    href !== "/" && (pathname === href || pathname.startsWith(`${href}/`));

  return (
    <nav
      aria-label="Main"
      className="navbar-fixed fixed top-0 left-0 right-0 z-50 glass-strong border-b border-white/[0.04]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <Image src="/logo.png" alt="" width={20} height={20} className="transition-transform group-hover:-rotate-12" />
            <span className="text-lg font-bold tracking-tight text-gradient-gold">
              ParseForge
            </span>
          </Link>

          <div className="flex items-center gap-2 md:gap-4">
            <div className="hidden md:flex items-center gap-4">
              {links.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={isCurrent(href) ? "page" : undefined}
                  className={cn(
                    "text-xs hover:text-gold-from transition-interactive",
                    isCurrent(href) ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {label}
                </Link>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => setHowItWorksOpen(true)}
              >
                How It Works
              </Button>
            </div>

            <ThemeToggle />

            {/* Non-modal: opening the dialog from a modal menu leaves the page
                unclickable once both close. */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="md:hidden" aria-label="Menu">
                  <Menu className="size-4" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {links.map(({ href, label }) => (
                  <DropdownMenuItem key={href} asChild className="min-h-11">
                    <Link href={href} aria-current={isCurrent(href) ? "page" : undefined}>
                      {label}
                    </Link>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="min-h-11" onSelect={() => setHowItWorksOpen(true)}>
                  How It Works
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
      <HowItWorksDialog open={howItWorksOpen} onOpenChange={setHowItWorksOpen} />
    </nav>
  );
}
