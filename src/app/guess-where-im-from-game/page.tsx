import type { Metadata } from "next";
import { DossierGame } from "@/components/game/DossierGame";
import { PlayOfficial } from "@/components/puzzle/PlayOfficial";
import { Faq } from "@/components/shared/Faq";
import { JsonLd } from "@/components/shared/JsonLd";
import Link from "@/components/shared/Link";
import { PageShell } from "@/components/shared/PageShell";
import { CLUES, GUESSES, MAX_SCORE } from "@/lib/official/scoring";
import { originleGameJsonLd } from "@/lib/seo/jsonld";
import { pageMetadata } from "@/lib/seo/metadata";
import { officialUrl } from "@/lib/seo/site";
import { gameDateAt } from "@/lib/time/game-day";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Guess Where I'm From Game — Play Free Daily & Unlimited",
  description:
    "Play a free 'Guess Where I'm From' country game right in your browser — 8 progressive cultural clues, 3 tries, unlimited rounds & friend challenges — plus the full Originle guide and archive.",
  path: "/guess-where-im-from-game",
});

const fmt = (n: number) => n.toLocaleString("en-US");

const SIGNS = [
  { title: "A real person on camera", text: "One guest a day, filmed talking about themself in short videos, with captions." },
  { title: `${CLUES} clues, one at a time`, text: "Their language, something from home, the landscape, a tradition, how big the country feels. The last one shows its outline." },
  { title: `${GUESSES} guesses`, text: "Type a country to guess. A wrong one tells you how far it was from the answer, in kilometres." },
  { title: "A spinning globe", text: "Players tap countries to flag hunches and build a shortlist while they listen." },
  { title: `A score out of ${fmt(MAX_SCORE)}`, text: "Every clue opened and every miss costs points. Results are shared as red and green squares." },
  { title: "The same guest for everyone", text: "On release days, everyone meets the same guest. Past guests stay playable in the official archive." },
];

const READING = [
  { title: "Listen before you read", text: "The first video is free and the sound of a language says a lot: tones, rolled r's, long compound words. Even a greeting narrows things to a language family." },
  { title: "Treat food as a region", text: "A dish or a spice mix is usually shared by several neighbours. Use it to pick the region, then wait for the clue that splits it." },
  { title: "Let the weather rule out continents", text: "Monsoons, deserts, snow, islands or high plateaus remove whole parts of the world at once." },
  { title: "Don't trust the accent", text: "Many guests grew up abroad. An American or Australian accent doesn't make the answer the US or Australia." },
];

const FAQ = [
  {
    question: "What is the game where you guess where someone is from?",
    answer:
      "It's most likely Originle, a free daily game at originle.io. In each puzzle, a real person appears in eight short video clues, and you guess the country they represent in three tries, scored out of 10,000.",
  },
  {
    question: "What's the video game where people talk and you guess their country?",
    answer:
      "If you remember one guest speaking in short clips, eight clues and three country guesses, the game is Originle at originle.io. You listen for language, food, family and geography clues to identify the country the guest represents. This site is its independent hints and answer guide.",
  },
  {
    question: "Is Originle a nationality guessing game?",
    answer:
      "Nearly, but not quite. The answer is the country a guest represents through their roots and culture, which isn't always their passport or where they live. A guest who grew up in London can be representing Iraq, and the game can refuse a passport country as a guess.",
  },
  {
    question: "Where can I play it?",
    answer: "At originle.io, in any web browser, free and with no account. Your progress is saved in the browser you play in.",
  },
  {
    question: "Are the people in Originle real or AI-generated?",
    answer:
      "Originle's official Questions panel says every guest is a real person, telling you about the country they represent in their own words. That describes the guests; it is not a guarantee that no AI tools are used anywhere in producing the game.",
  },
  {
    question: "Can I play the ones I missed?",
    answer: "Yes. The game keeps an archive of every past guest, playable with the same three guesses. Our archive has hints and the answer for each one.",
  },
  {
    question: "What is the 'Where am I from?' game where you guess the person's country?",
    answer:
      "The viral video version is Originle (originle.io), which paused on hiatus after 31 daily guests on November 4, 2026. Right at the top of this page you can also play Passport Dossier — our free daily and unlimited cultural country guessing game using the same progressive-clue, 3-guess, border-distance format, or build a custom link so friends can guess where you're from.",
  },
  {
    question: "Can I be a guest on Originle?",
    answer: "Yes. The game's Questions panel has a sign-up link for would-be guests, and Originle says it pays $25 to each guest it selects.",
  },
];

export default function GuessWhereImFromPage() {
  const today = gameDateAt(new Date());
  return (
    <PageShell
      path="/guess-where-im-from-game"
      crumbName="Guess where I'm from game"
      title="Guess where someone is from — play free right here"
      lead={
        <>
          Looking for the <strong>&ldquo;Where am I from?&rdquo;</strong> country guessing game? Play today&apos;s free 8-clue cultural mystery
          right below with zero sign-up, or scroll down for the complete guide to <strong>Originle</strong> (the viral video game at originle.io)
          and its 31-guest archive.
        </>
      }
    >
      <div className="mb-10 min-w-0">
        <DossierGame mode="daily" initialGameDate={today} showPlaylistBar />
      </div>

      <section aria-labelledby="play-now-here" className="sheet mb-12 border-teal/40 p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-[60ch]">
            <p className="text-xs font-bold uppercase tracking-wider text-teal">Keep playing · Free in your browser</p>
            <h2 id="play-now-here" className="heading mt-1">
              More &ldquo;Guess Where I&apos;m From&rdquo; modes &amp; friend challenges
            </h2>
            <p className="mt-2 muted">
              Finished today&apos;s mystery? Switch to endless practice across all 197 countries, focus on food or language clues, or send friends a custom link to guess your own roots.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/play/unlimited" className="btn btn-primary">
              Play Unlimited Mode
            </Link>
            <Link href="/play/create" className="btn btn-ghost">
              Challenge friends
            </Link>
          </div>
        </div>
        <ul className="mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <li className="flex flex-col rounded-md border border-rule bg-paper p-4">
            <h3 className="font-display text-lg font-semibold">
              <Link href="/play/unlimited" className="inline-link">Unlimited Country Mystery</Link>
            </h3>
            <p className="mt-1.5 text-sm muted">
              Play back-to-back cultural dossiers across all 197 countries with continent filters and endless streak tracking.
            </p>
          </li>
          <li className="flex flex-col rounded-md border border-rule bg-paper p-4">
            <h3 className="font-display text-lg font-semibold">
              <Link href="/play/food" className="inline-link">Guess by Food</Link>
            </h3>
            <p className="mt-1.5 text-sm muted">
              Identify countries strictly from signature dishes, spices, street snacks, and culinary traditions.
            </p>
          </li>
          <li className="flex flex-col rounded-md border border-rule bg-paper p-4">
            <h3 className="font-display text-lg font-semibold">
              <Link href="/play/language" className="inline-link">Guess by Language</Link>
            </h3>
            <p className="mt-1.5 text-sm muted">
              Read scripts, everyday greetings, and linguistic clues to pinpoint the country behind the words.
            </p>
          </li>
          <li className="flex flex-col rounded-md border border-rule bg-paper p-4">
            <h3 className="font-display text-lg font-semibold">
              <Link href="/play/create" className="inline-link">Challenge Friends</Link>
            </h3>
            <p className="mt-1.5 text-sm muted">
              Create your own &ldquo;guess where I&apos;m from&rdquo; clue card for any of 197 countries and share a link in seconds.
            </p>
          </li>
        </ul>
      </section>

      <nav aria-label="Start with Originle" className="mb-10 flex flex-wrap gap-3">
        <a href={officialUrl("/", "guess_where_from_intro")} className="btn btn-ghost" target="_blank" rel="noopener" data-ga-event="official_link_click">
          Visit official originle.io archive
        </a>
        <Link href="/hints" className="btn btn-ghost">Today&apos;s Originle hints</Link>
        <Link href="/archive" className="btn btn-ghost">Browse 31 past Originle guests</Link>
      </nav>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-16">
          <section aria-labelledby="signs">
            <h2 id="signs" className="heading">
              Is this the game you saw?
            </h2>
            <p className="mt-3 max-w-[66ch] muted">
              Trying to remember the game&apos;s name from a video? Originle is the daily country guessing game with people talking
              about their lives, rather than a map, flag or street scene. Check these details against the game you saw.
            </p>
            <ul className="mt-6 grid gap-px overflow-hidden rounded-md border border-rule bg-rule sm:grid-cols-2">
              {SIGNS.map((sign) => (
                <li key={sign.title} className="bg-card p-5">
                  <h3 className="font-display text-lg font-semibold">{sign.title}</h3>
                  <p className="mt-1.5 muted">{sign.text}</p>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="play" className="prose-block">
            <h2 id="play" className="heading">
              How to play it
            </h2>
            <ol>
              <li>
                Open{" "}
                <a href={officialUrl("/", "guess_where_from")} className="inline-link" target="_blank" rel="noopener" data-ga-event="official_link_click">
                  originle.io
                </a>{" "}
                and watch today&apos;s guest introduce themself.
              </li>
              <li>Guess a country when one fits, or reveal the next clue. Each clue makes it easier and lowers the points on offer.</li>
              <li>After a wrong guess, read the distance. Under 500 km suggests looking nearby, but does not mean the countries share a border.</li>
              <li>The round ends on a right answer, a third miss, or giving up. Then the guest tells you where they&apos;re from.</li>
            </ol>
            <p>
              The full rules and the exact points are in{" "}
              <Link href="/how-to-play" className="inline-link">
                how to play Originle
              </Link>
              , and the{" "}
              <Link href="/originle-score-calculator" className="inline-link">
                score calculator
              </Link>{" "}
              works out any round.
            </p>
          </section>

          <section aria-labelledby="roots" className="prose-block">
            <h2 id="roots" className="heading">
              It&apos;s about roots, not passports
            </h2>
            <p>
              People often describe it as a guess-the-nationality game, but Originle asks which country a guest <em>represents</em>. Many
              guests are part of a diaspora: born or raised in one country, with family and culture from another. The answer is the country
              of their roots and culture, not necessarily where they live now or which passport they hold.
            </p>
            <p>That&apos;s what makes it more than a geography quiz. You&apos;re listening for a person&apos;s story, not reading a map.</p>
          </section>

          <section aria-labelledby="reading">
            <h2 id="reading" className="heading">
              How to guess where someone is from
            </h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              {READING.map((tip) => (
                <div key={tip.title} className="border-l-2 border-teal pl-4">
                  <h3 className="subheading">{tip.title}</h3>
                  <p className="mt-1.5 muted">{tip.text}</p>
                </div>
              ))}
            </div>
            <p className="mt-6">
              Stuck on today&apos;s guest?{" "}
              <Link href="/hints" className="inline-link">
                Today&apos;s hints
              </Link>{" "}
              open one at a time, and the{" "}
              <Link href="/today" className="inline-link">
                answer page
              </Link>{" "}
              keeps the country folded until you ask.
            </p>
          </section>

          <section aria-labelledby="faq">
            <h2 id="faq" className="heading">
              Questions
            </h2>
            <div className="mt-6">
              <Faq items={FAQ} />
            </div>
          </section>
        </div>

        <aside className="min-w-0 space-y-8 lg:sticky lg:top-24 lg:self-start">
          <PlayOfficial campaign="guess_where_from" />
          <section aria-labelledby="more" className="sheet p-5">
            <h2 id="more" className="subheading">
              Wanted something else?
            </h2>
            <p className="mt-2 text-[0.97rem] muted">
              If the game you saw used a map, a flag or Street View in place of a person, it may have been one of these.
            </p>
            <p className="mt-3 text-[0.97rem]">
              <Link href="/games-like-originle" className="inline-link">
                Ten games like Originle
              </Link>
            </p>
          </section>
        </aside>
      </div>
      <JsonLd data={originleGameJsonLd()} />
    </PageShell>
  );
}
