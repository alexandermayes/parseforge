import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import Script from "next/script";
import "./globals.css";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import MemberCheck from "./components/MemberCheck";
import PostHogProvider from "./components/PostHogProvider";
import ThemeProvider from "./components/ThemeProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  // Only a few small numbers and codes use it, none of them on a page as it opens.
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL("https://parseforge.gg"),
  title: {
    // WoW Forever leads, but "Classic" and "TBC" stay: `wow classic log
    // analyzer` converts at 33%. Don't chase `tbc audit` here. It looks like
    // tool intent but is navigational for the competitor tbc-audit.com (0.58%
    // CTR at position 4.7); audit intent lives on /tbc-audit.
    default: "WoW Forever, Classic & TBC Log Analyzer — ParseForge",
    template: "%s | ParseForge",
  },
  description:
    "Free WoW Forever, Classic and TBC log analyzer. Paste a Warcraft Logs URL to compare your parse with top players and catch missing enchants, buffs and consumables.",
  keywords: [
    "WoW Forever",
    "WoW Forever logs",
    "WoW Classic",
    "Warcraft Logs",
    "WoW log analyzer",
    "DPS analysis",
    "raid analysis",
    "WoW Classic TBC",
    "WoW Classic WotLK",
    "TBC audit",
    "raid audit",
    "TBC Anniversary logs",
    "gear audit",
    "buff tracking",
    "consumable tracking",
    "raid performance",
    "WoW parse",
    "log analyzer",
    "ParseForge",
  ],
  authors: [{ name: "ParseForge" }],
  creator: "ParseForge",
  alternates: {
    canonical: "https://parseforge.gg",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://parseforge.gg",
    siteName: "ParseForge",
    title: "ParseForge — WoW Forever, Classic & TBC Log Analyzer",
    description:
      "Free log analyzer for WoW Forever, Classic and TBC. Paste a Warcraft Logs URL to compare your raid DPS with top players, audit gear and buffs, and get improvement tips.",
    images: [
      {
        url: "https://parseforge.gg/opengraph-image",
        width: 1200,
        height: 630,
        alt: "ParseForge, the WoW Forever and Classic log analyzer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ParseForge — WoW Forever, Classic & TBC Log Analyzer",
    description:
      "Free log analyzer for WoW Forever, Classic and TBC. Paste a Warcraft Logs URL to compare your raid DPS with top players, audit gear and buffs, and get improvement tips.",
    images: ["https://parseforge.gg/opengraph-image"],
  },
};

const GOOGLE_CMP_PUB_ID = process.env.NEXT_PUBLIC_GOOGLE_CMP_PUB_ID ?? "";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      // On <html>, because --font-sans is declared on :root and can only see
      // variables set there.
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <head>
        {/* Read by Wowhead's tooltips, which report pages and the styleguide load. */}
        <Script id="wowhead-config" strategy="beforeInteractive">
          {`const whTooltips = {colorLinks: true, iconizeLinks: true, renameLinks: true, iconSize: 'small'};`}
        </Script>
        {GOOGLE_CMP_PUB_ID && (
          <Script
            id="google-cmp"
            src={`https://fundingchoicesmessages.google.com/i/${GOOGLE_CMP_PUB_ID}?ers=1`}
            strategy="afterInteractive"
            async
          />
        )}
      </head>
      <body className="flex min-h-screen flex-col bg-background antialiased">
        <ThemeProvider>
          <PostHogProvider>
            <a
              href="#content"
              className="fixed top-2 left-2 z-[60] -translate-y-20 rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground focus:translate-y-0"
            >
              Skip to content
            </a>
            <Navbar />
            <div id="content" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 outline-none sm:px-6 lg:px-8">
              {children}
            </div>
            <Footer />
            <MemberCheck />
          </PostHogProvider>
        </ThemeProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
