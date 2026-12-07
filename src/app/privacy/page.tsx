import type { Metadata } from "next";
import { PageShell } from "@/components/shared/PageShell";
import { pageMetadata } from "@/lib/seo/metadata";
import { SITE } from "@/lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "Privacy",
  description:
    "What originlegame.app stores: local browser progress, anonymous aggregated game histograms and grid rarity counts, user-submitted friend challenges, and privacy-minded analytics.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <PageShell
      path="/privacy"
      crumbName="Privacy"
      title="Privacy"
      lead="Short version: no accounts, no advertising cookies, streaks stay in your browser, and game stats are stored only as anonymous aggregate counts."
    >
      <div className="prose-block narrow">
        <h2 className="heading">No accounts or personal profiles</h2>
        <p>
          The site has no user accounts, sign-ups, or comment forms. Opening Originle hints and answers or running any geography
          solver happens entirely in your browser and is not sent to our servers.
        </p>

        <h2 className="heading pt-6">Local browser progress (localStorage)</h2>
        <p>
          When you play Passport Dossier, Border Hop, Geo Rarity Grid, or other modes under <code>/play</code>, your daily completion
          stamps, streaks, and 3-Minute Daily Playlist progress are saved only in your browser&apos;s <code>localStorage</code>. Clearing
          site data in your browser removes that progress.
        </p>

        <h2 className="heading pt-6">Anonymous game statistics &amp; rarity counts</h2>
        <p>
          When you complete a daily game on <code>/play</code> (Passport Dossier, Food, Language, Silhouette, Border Hop, or Geo Rarity
          Grid), your browser submits the game date, mode, rounded 500-point score bucket, clue solve number, or Geo Rarity Grid cell
          country codes to our Cloudflare D1 database. We store only anonymous aggregate totals (play counts per score bucket and pick
          counts per grid square) so we can show global percentiles and rarity tiers. No accounts, cookies, device fingerprints, or
          personal identifiers are stored alongside these counts.
        </p>

        <h2 className="heading pt-6">Friend challenges (/play/create &amp; /play/c/[id])</h2>
        <p>
          If you create a custom &ldquo;Guess Where I&apos;m From&rdquo; puzzle at <code>/play/create</code>, we store the chosen country
          code, the nickname you enter, your 5 to 8 clues, and aggregate play/solve/score counters in Cloudflare D1 under a random
          8-character link (<code>/play/c/[id]</code>). Friend challenge pages are marked <code>noindex</code> so search engines do not
          index them, and automated filters reject URLs, email addresses, phone numbers, and profanity. Because anyone with the link
          can view the challenge, please avoid putting private personal information in your nickname or clues.
        </p>

        <h2 className="heading pt-6">Analytics &amp; hosting</h2>
        <p>
          When analytics is switched on, we use Google Analytics 4 to count page views and a few interactions (such as opening a hint,
          running a solver, or completing a game), keeping only short campaign tags (such as utm_source=chatgpt.com) and excluding
          other query parameters and fragments. Google signals and ad personalisation are turned off, and advertising storage is denied.
          Google may still set its own analytics cookies; you can block them with any content blocker and the site works the same.
        </p>
        <p>
          Our host, Cloudflare, processes the technical data any website receives (IP address, browser, the page requested) to deliver and
          protect the site.
        </p>

        <h2 className="heading pt-6">Links to other sites</h2>
        <p>Links to originle.io and other games take you to sites with their own privacy policies.</p>

        <h2 className="heading pt-6">Contact</h2>
        <p>
          Questions or challenge removal requests:{" "}
          <a href={`mailto:${SITE.contactEmail}`} className="inline-link">{SITE.contactEmail}</a>. Last updated December 7, 2026.
        </p>
      </div>
    </PageShell>
  );
}
