import Link from "next/link";
import LegalPage, { LegalSection } from "@/app/components/LegalPage";
import { pageMetadata } from "@/lib/page-metadata";
import { patreonUrl, supporterTierOn } from "@/lib/supporter-config";

export const metadata = pageMetadata({
  title: "Terms of Service",
  description:
    "The terms for using ParseForge, a free, informational raid-log analyzer for WoW Forever and WoW Classic that is not affiliated with Blizzard or Warcraft Logs.",
  path: "/terms",
});

export default function TermsOfServicePage() {
  return (
    <LegalPage
      title="Terms of Service"
      icon="inv_scroll_11"
      path="/terms"
      updated={patreonUrl() ? "2026-12-30" : "2026-09-06"}
      intro={
        <>
          Short and plain-language, because ParseForge is a small free tool, not a business you&apos;re signing a
          contract with.
        </>
      }
      related={{ href: "/privacy", label: "Privacy Policy", icon: "ability_stealth" }}
    >
      <LegalSection title="The service" icon="trade_blacksmithing">
        <p>
          ParseForge is a free tool, operated by an individual, provided &quot;as is&quot; with no service-level
          commitment. It may change, break, or go away at any time without notice.
        </p>
      </LegalSection>

      <LegalSection title="Not affiliated with Blizzard or Warcraft Logs" icon="inv_banner_03">
        <p>
          ParseForge is not affiliated with, endorsed by, or sponsored by Blizzard Entertainment or Warcraft Logs
          (RPGLogs). World of Warcraft and related marks are trademarks of Blizzard Entertainment.
        </p>
      </LegalSection>

      <LegalSection title="Analysis is informational" icon="inv_gizmo_01">
        <p>
          The DPS/HPS comparisons, gear and consumable audits, and improvement suggestions ParseForge produces are
          informational only. We make no warranty that they are accurate, complete, or right for your character or
          situation. Use them at your own risk.
        </p>
      </LegalSection>

      {patreonUrl() && (
        <LegalSection title="Supporting ParseForge" icon="inv_misc_coin_02">
          <p>
            Supporting ParseForge is optional. Patreon takes the payment, and its terms cover billing and cancelling.
          </p>
          {supporterTierOn() && (
            <p>
              Supporters get the perks listed on the{" "}
              <Link href="/support" className="link">
                support page
              </Link>{" "}
              for as long as they hold the Supporter role in our Discord server. The perks can change, and like the rest
              of the service they come &quot;as is&quot;: they can&apos;t help when Warcraft Logs or ParseForge is down.
            </p>
          )}
        </LegalSection>
      )}

      <LegalSection title="Acceptable use" icon="spell_holy_sealofprotection">
        <p>
          Don&apos;t scrape the site, run automated bulk queries against it, try to circumvent rate limits, or otherwise
          use it in a way that disrupts or abuses the service or the upstream Warcraft Logs API. Report data itself is
          Warcraft Logs&apos; public data and remains subject to Warcraft Logs&apos; own terms.
        </p>
      </LegalSection>

      <LegalSection title="Limitation of liability" icon="inv_misc_bone_humanskull_01">
        <p>
          To the maximum extent permitted by law, the operator is not liable for any damages arising out of your use of
          ParseForge.
        </p>
      </LegalSection>

      <LegalSection title="Governing law" icon="inv_scroll_03">
        <p>These terms are governed by the laws of the State of California, USA.</p>
      </LegalSection>

      <LegalSection title="Changes to these terms" icon="inv_misc_pocketwatch_01">
        <p>
          If these terms change, we&apos;ll post the update here with a new &quot;Last updated&quot; date at the top of
          the page.
        </p>
      </LegalSection>

      <LegalSection title="Contact" icon="inv_letter_15">
        <p>
          Questions about these terms? Email{" "}
          <a href="mailto:info@lootlistplus.com" className="link">
            info@lootlistplus.com
          </a>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}
