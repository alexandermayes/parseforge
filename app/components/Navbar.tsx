"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useSelectedLayoutSegments } from "next/navigation";
import { Menu, MessageCircle } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { displayFont } from "@/app/fonts";
import { Button } from "@/components/ui/button";
import { GAME_PAGES } from "@/lib/games";
import { cn } from "@/lib/utils";
import DiscordCta, { DiscordLink } from "./DiscordCta";
import GameSlot from "./GameSlot";
import GamesMenu from "./GamesMenu";
import LinkPending from "./LinkPending";
import ThemeToggle from "./ThemeToggle";

const ITEM =
  "inline-flex h-10 items-center rounded-md px-3 text-sm font-medium transition-colors hover:text-foreground";

/**
 * The links are in the HTML at every width, so each game page has a crawlable
 * path from everywhere. On a phone, CSS swaps them for the menu.
 */
export default function Navbar() {
  const pathname = usePathname() ?? "/";
  // Home is the page with nothing under the layout, whatever the address says.
  // When the home page is rebuilt each hour the server is told its address is
  // "/index", and a header built from that differs from the browser's.
  const atHome = useSelectedLayoutSegments().length === 0;
  const inSection = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const item = (current: boolean) => cn(ITEM, current ? "text-foreground" : "text-muted-foreground");

  const newReport = !atHome && { href: "/", label: "New report" };
  const guides = { href: "/guides", label: "Guides" };
  const guilds = { href: "/guild", label: "Guilds" };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background">
      <nav
        aria-label="Main"
        className="mx-auto flex h-(--header-height) max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8"
      >
        <Link href="/" className="-ml-1 flex h-11 items-center gap-2 px-1">
          <Image src="/logo.png" alt="" width={20} height={20} />
          <span className={cn(displayFont.variable, "type-logo text-gold-from")}>ParseForge</span>
          <LinkPending />
        </Link>

        <div className="flex items-center gap-1">
          <div className="hidden items-center gap-1 md:flex">
            {newReport && (
              <Link href={newReport.href} className={item(false)}>
                {newReport.label}
                <LinkPending />
              </Link>
            )}
            <GamesMenu pathname={pathname} className={item(GAME_PAGES.some(({ href }) => inSection(href)))} />
            <Link
              href={guilds.href}
              aria-current={inSection(guilds.href) ? "page" : undefined}
              className={item(inSection(guilds.href))}
            >
              {guilds.label}
              <LinkPending />
            </Link>
            <Link
              href={guides.href}
              aria-current={inSection(guides.href) ? "page" : undefined}
              className={item(inSection(guides.href))}
            >
              {guides.label}
              <LinkPending />
            </Link>
            <DiscordCta placement="nav" className="mx-2" />
          </div>

          <ThemeToggle />

          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="-mr-2 size-11 md:hidden" aria-label="Menu">
                <Menu aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              {newReport && (
                <DropdownMenuItem asChild className="min-h-11">
                  <Link href={newReport.href}>
                    {newReport.label}
                    <LinkPending />
                  </Link>
                </DropdownMenuItem>
              )}
              {GAME_PAGES.map(({ href, icon, label }) => (
                <DropdownMenuItem key={href} asChild className="min-h-11">
                  <Link href={href} aria-current={inSection(href) ? "page" : undefined}>
                    <GameSlot icon={icon} size="sm" />
                    {label}
                    <LinkPending />
                  </Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem asChild className="min-h-11">
                <Link href={guilds.href} aria-current={inSection(guilds.href) ? "page" : undefined}>
                  {guilds.label}
                  <LinkPending />
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild className="min-h-11">
                <Link href={guides.href} aria-current={inSection(guides.href) ? "page" : undefined}>
                  {guides.label}
                  <LinkPending />
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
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
      <span aria-hidden className="forge-line" />
    </header>
  );
}
