import type { ReactNode } from "react";
import LegalPage, { LegalSection } from "@/app/components/LegalPage";
import { pageMetadata } from "@/lib/page-metadata";
import { patreonUrl, supporterTierOn } from "@/lib/supporter-config";

export const metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "How ParseForge handles your data — Warcraft Logs report processing, Upstash caching, PostHog analytics, consent choices, and your privacy rights.",
  path: "/privacy",
});

// What this page says about signing in and paying is only there once the site offers it.
const SIGN_IN = supporterTierOn();
const PATREON = patreonUrl() !== "";

function Code({ children }: { children: ReactNode }) {
  return <code className="rounded bg-surface-2 px-1.5 py-0.5 text-sm break-all">{children}</code>;
}

const THIRD_PARTIES: { name: string; does: ReactNode }[] = [
  {
    name: "Warcraft Logs (RPGLogs)",
    does: (
      <>
        The source of the report data you paste a link to. We query their API on your behalf. Boss icons load from{" "}
        <Code>assets.rpglogs.com</Code>, so your browser makes requests directly to their servers on pages that show
        them.
      </>
    ),
  },
  {
    name: "Google",
    does: "Provides our consent management dialog and serves the AdSense display ads on the report-analysis and raid-audit pages.",
  },
  { name: "PostHog", does: "Product analytics, described above." },
  {
    name: "Vercel",
    does: "Hosts the site, holds the cached report data, and provides traffic and performance analytics.",
  },
  { name: "Upstash", does: "Provides the Redis cache that temporarily holds report data." },
  {
    name: "Wowhead",
    does: (
      <>
        Supplies item tooltips and game icons from <Code>wow.zamimg.com</Code>. Every page loads its tooltip script, so
        your browser makes requests directly to Wowhead&apos;s servers wherever you are on the site.
      </>
    ),
  },
  ...(SIGN_IN
    ? [{ name: "Discord", does: "Signs supporters in and tells us who holds the Supporter role, described above." }]
    : []),
  ...(PATREON
    ? [{ name: "Patreon", does: "Takes payments from supporters on its own site, under its own privacy policy." }]
    : []),
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      icon="ability_stealth"
      path="/privacy"
      updated="2026-12-30"
      intro="ParseForge is a small, free tool. This page explains in plain language what data we process, why, and what choices you have."
      related={{ href: "/terms", label: "Terms of Service", icon: "inv_scroll_11" }}
    >
      <LegalSection title="Who we are" icon="trade_blacksmithing">
        <p>
          ParseForge (parseforge.gg) is a free raid-log analyzer for WoW Forever and WoW Classic, operated by an
          individual, not a company. If you have questions about this policy or your data, email{" "}
          <a href="mailto:info@lootlistplus.com" className="link">
            info@lootlistplus.com
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="What ParseForge processes" icon="inv_scroll_07">
        <p>
          When you paste a Warcraft Logs report URL, ParseForge fetches the public report data from Warcraft Logs&apos;
          API on your behalf and analyzes it. We cache that data, and the analysis we compute from it, on our servers
          (at Vercel and Upstash) so that the same report loads quickly the next time and we don&apos;t ask Warcraft
          Logs for it twice.
        </p>
        <p>
          While a log may still be recording, we use a cached copy for about 10 minutes, or for up to an hour if Warcraft
          Logs isn&apos;t answering. Once the log is finished, we keep the copy for about a day, and replace it the next
          time someone opens the report after that. A log you make private or delete on Warcraft Logs can stay visible
          here until its copy is replaced.
        </p>
        <p>
          If a report is public, its code is also kept in a short list (internally called <Code>pf:recent_reports</Code>
          ) that we use to build our sitemap and power the &quot;recent reports&quot; links on the homepage. We never
          store private report data this way.
        </p>
        {SIGN_IN ? (
          <>
            <p>
              You don&apos;t need an account to use ParseForge, and it has no passwords. Supporters can sign in with
              Discord. Discord then sends us your profile, without your email address, and we keep two things from it:
              your user id and your name. We also ask Discord whether you hold the Supporter role in the ParseForge
              server.
            </p>
            <p>
              That is stored in a signed cookie in your browser, not in a database of ours. The cookie lasts up to 30
              days after your last visit, and signing out deletes it. While you use the site, your Discord user id also
              counts your requests against our rate limits, in a counter that expires within minutes.
            </p>
          </>
        ) : (
          <p>
            ParseForge has no user accounts. There is no login, no password, and no payment processing anywhere on the
            site. We don&apos;t collect or store that kind of data because we don&apos;t have anywhere to put it.
          </p>
        )}
        {PATREON && (
          <p>
            Payments from supporters happen on Patreon. ParseForge never sees your card or bank details.
          </p>
        )}
        <p>
          The report data shown on the site (player names, gear, buffs, parses, and rankings) comes from the public
          Warcraft Logs API and belongs to Warcraft Logs and the report&apos;s uploader. ParseForge only fetches a
          report when you paste its link. That data is cached, as described above, and shown back to you. It is not
          resold or repackaged. The report-analysis pages and the raid-audit page, which display it, also carry the
          advertising described below.
        </p>
      </LegalSection>

      <LegalSection title="Analytics" icon="inv_misc_spyglass_03">
        <p>
          We use PostHog to understand how the site is used. It records pageviews and automatically captured
          interactions like clicks and form submissions. Those events are sent through our own <Code>/ingest</Code> path
          rather than directly to PostHog&apos;s servers.
        </p>
        <p>
          Session replay (a recording of how you interact with the page) never starts automatically. It only runs after
          you&apos;ve given full consent, and even then every form input is masked and browser console logs are never
          captured.
        </p>
        <p>
          If you&apos;re visiting from the EEA or UK, the Google consent dialog described below controls this: if you
          decline, PostHog runs in a memory-only mode and sets no cookies. If you&apos;re visiting from outside the
          EEA/UK, analytics are on by default, consistent with how most sites operate for visitors outside those
          regions.
        </p>
        <p>
          Separately, Vercel Analytics and Vercel Speed Insights collect aggregate traffic counts and page-performance
          (Web Vitals) data for every visitor. This is not tied to an individual profile.
        </p>
      </LegalSection>

      <LegalSection title="Advertising and your consent choices" icon="inv_misc_coin_02">
        <p>
          We use Google Privacy &amp; Messaging as our consent management platform, implementing the IAB Transparency
          &amp; Consent Framework (TCF) v2.2. Google AdSense serves display ads on the report-analysis pages
          (parseforge.gg/analyze/&hellip;) and the raid-audit page (parseforge.gg/tbc-audit). No other page carries ads.
          {SIGN_IN && " Signed-in supporters don't get ads, and the ad script isn't loaded for them."}
        </p>
        <p>
          The ad script can see the page URL and the general browser information any third-party script on a page
          receives, such as browser type, device type, and similar technical signals. ParseForge does not pass it your
          report code, character name, or any other analysis content.
        </p>
        <p>
          If you&apos;re visiting from the EEA or UK, the ad script is not loaded at all unless you&apos;ve given
          consent through the dialog above. If you decline or leave the dialog unanswered, the script is never
          requested. See{" "}
          <a
            href="https://policies.google.com/technologies/ads"
            target="_blank"
            rel="noopener noreferrer"
            className="link"
          >
            Google&apos;s advertising privacy page
          </a>{" "}
          for what Google does with the data once an ad loads.
        </p>
        <p>
          You can change your mind at any time by re-opening the consent dialog from wherever your browser or the page
          surfaces it.
        </p>
      </LegalSection>

      <LegalSection title="Third parties" icon="achievement_guildperk_everybodysfriend">
        <ul className="space-y-3">
          {THIRD_PARTIES.map(({ name, does }) => (
            <li key={name}>
              <strong className="block font-medium text-foreground">{name}</strong> {does}
            </li>
          ))}
        </ul>
      </LegalSection>

      <LegalSection title="Your rights" icon="inv_shield_06">
        <p>
          If you&apos;re in the EEA or UK, GDPR / UK GDPR gives you the right to access, correct, erase, or restrict the
          personal data we process about you, to receive a copy in a portable format, to object to processing, and to
          withdraw consent at any time.
        </p>
        <p>
          If you&apos;re a California resident, CCPA/CPRA applies: ParseForge does not sell your personal information
          for money. Advertising on the report-analysis and raid-audit pages may constitute &quot;sharing&quot; for
          cross-context behavioral advertising under California law. The consent dialog above is your control over that.
          You have the right to know what we hold and the right to have it deleted.
        </p>
        <p>
          To exercise any of these rights, email{" "}
          <a href="mailto:info@lootlistplus.com" className="link">
            info@lootlistplus.com
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="Children" icon="inv_misc_toy_07">
        <p>
          ParseForge is not directed to children under 13, and we do not knowingly collect personal information from
          them.
        </p>
      </LegalSection>

      <LegalSection title="Changes to this policy" icon="inv_misc_pocketwatch_01">
        <p>
          If this policy changes, we&apos;ll post the update here with a new &quot;Last updated&quot; date at the top of
          the page.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
