import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "@playwright/test";
import { Awaiting } from "../src/components/puzzle/Awaiting";
import { PENDING_PUZZLE_MARKER } from "../src/lib/edge/cache-signals";
import { gameDateAt, puzzleNumberOn } from "../src/lib/time/game-day";

const number = puzzleNumberOn(gameDateAt(new Date()));

test.describe("daily pages", () => {
  test("home shows today's guest with the answer folded away", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Originle game");
    await expect(page.getByRole("link", { name: "Play at originle.io", exact: true })).toHaveAttribute(
      "href", "https://originle.io/?utm_source=originlegame.app&utm_medium=referral&utm_campaign=home_hero",
    );
    await expect(page.getByRole("heading", { name: `Where is Fixture ${number} from?` })).toBeVisible();
    const answer = page.locator("details", { hasText: `Originle #${number} answer` });
    await expect(answer).not.toHaveAttribute("open", "");
    await expect(answer.locator(".stamp")).toBeHidden();
    await answer.locator("summary").click();
    await expect(answer.locator(".stamp")).toContainText("KENYA");
  });

  test("the answer is in the served HTML for search engines", async ({ request }) => {
    const html = (await (await request.get("/today")).text()).replace(/<!-- -->/g, "");
    expect(html).toContain(`Originle answer today: #${number}`);
    expect(html).toContain("represents Kenya");
    expect(html).toContain(`The Originle #${number} answer for`);
    expect(html).toContain("is Kenya. The guest is Fixture");
    expect(html).toContain(`href="/archive/${number}"`);
    expect(html).toContain(`"citation":"https://originle.io/fixture-${number}/day.js"`);
    expect(html).toContain(`href="https://originle.io/fixture-${number}/day.js"`);
    expect(html).toContain('"@type":"Article"');
    expect(html).toContain('<link rel="canonical" href="https://originlegame.app/today"');
    expect(html).toContain("0 km in Originle");
    expect(html).not.toContain("sharing a border:");
    expect(html).not.toContain("It borders ");
  });

  test("opening every hint leaves the answer and clue titles folded", async ({ page }) => {
    await page.goto("/hints");
    const hints = page.locator('details[data-ga-event="hint_open"]');
    const answer = page.locator('details[data-ga-event="answer_reveal"]');
    const roadmap = page.locator('details[data-ga-event="roadmap_open"]');
    await page.getByRole("button", { name: "Open every hint" }).click();
    await expect(hints).toHaveCount(3);
    for (const hint of await hints.all()) await expect(hint).toHaveAttribute("open", "");
    await expect(page.getByText('starts with "K" and has 5 letters')).toBeVisible();
    await expect(answer).not.toHaveAttribute("open", "");
    await expect(answer.locator(".stamp")).toBeHidden();
    await expect(roadmap).not.toHaveAttribute("open", "");
    await page.getByRole("button", { name: "Fold everything away" }).click();
    for (const hint of await hints.all()) await expect(hint).not.toHaveAttribute("open", "");
  });

  test("archive lists every stored puzzle and links to its page", async ({ page }) => {
    await page.goto("/archive");
    await expect(page.locator("tbody tr")).toHaveCount(3);
    await expect(page.getByRole("link", { name: `Fixture ${number}: Originle #${number}`, exact: true })).toHaveAttribute("href", `/archive/${number}`);
    await page.getByRole("link", { name: "Hints & answer" }).nth(1).click();
    await expect(page).toHaveURL(new RegExp(`/archive/${number - 1}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Originle #${number - 1} answer and hints: Fixture ${number - 1}`);
    await page.getByText("Show the nearby countries").click();
    await expect(page.getByRole("cell", { name: /Rwanda/ })).toBeVisible();
    await expect(page.getByRole("link", { name: `Next: #${number}, Fixture ${number}` })).toBeVisible();
  });

  test("a puzzle page answers searches by date and guest name, folded", async ({ page, request }) => {
    const html = (await (await request.get(`/archive/${number}`)).text()).replace(/<!-- -->/g, "");
    expect(html).toContain(`Where is Fixture ${number} from in Originle?`);
    expect(html).toContain(`Fixture ${number}, the guest of Originle #${number}, represents Kenya.`);
    expect(html).toContain('"@type":"FAQPage"');
    await page.goto(`/archive/${number}`);
    const question = page.locator("details.fold", { hasText: `Where is Fixture ${number} from in Originle?` });
    await expect(question).not.toHaveAttribute("open", "");
    const explanation = page.locator("details.envelope", { hasText: `Originle #${number}: answer context` });
    await expect(explanation).not.toHaveAttribute("open", "");
    await expect(explanation.getByRole("heading", { name: "What confirms the answer" })).toBeHidden();
    await explanation.locator("summary").click();
    await expect(explanation.getByRole("heading", { name: "What confirms the answer" })).toBeVisible();
    await expect(explanation).toContainText("is Kenya. The guest is Fixture");
    await expect(explanation).toContainText("Language alone does not uniquely identify a country");
    const source = page.getByRole("region", { name: "Sources and record times" });
    await expect(source.locator("time")).toHaveCount(3);
    await expect(source.getByRole("link", { name: "published day.js data" })).toHaveAttribute("href", `https://originle.io/fixture-${number}/day.js`);
    const modified = await source.locator("time").nth(2).getAttribute("datetime");
    expect(html).toContain(`"dateModified":"${modified}"`);
  });

  test("the clue tracker shows only the clues already watched, with the stakes", async ({ page }) => {
    await page.goto("/hints");
    const tracker = page.locator(".sheet", { has: page.getByRole("heading", { name: "Which clue are you on?" }) });
    await expect(tracker.locator("ol li")).toHaveCount(1);
    await expect(tracker.getByText("10,000")).toBeVisible();
    // The fixture day has four clues, and the game prices clues by the day's count.
    await tracker.getByRole("button", { name: "Clue 3" }).click();
    await expect(tracker.locator("ol li")).toHaveCount(3);
    await expect(tracker.getByText("6,500")).toBeVisible();
    await expect(tracker.getByText("4,550")).toBeVisible();
  });

  test("the score calculator works out a round and reads share text", async ({ page }) => {
    await page.goto("/originle-score-calculator");
    const score = page.locator('[aria-live="polite"]').first();
    await expect(score).toContainText("9,250");
    await page.getByRole("group", { name: "Wrong guesses before the right one" }).getByRole("button", { name: "1" }).click();
    await expect(score).toContainText("6,480");
    await page.getByRole("button", { name: "Missed all three" }).click();
    await expect(score).toContainText("0–1,000");
    await page.getByLabel("Distance of your closest guess (km)").fill("1500");
    await expect(score).toContainText("370");
    await page.getByLabel(/Or paste the result/).fill("Originle #11 · 7,000\n🟥🟩 · 1/8 clues");
    await page.getByRole("button", { name: "Read my result" }).click();
    await expect(score).toContainText("7,000");
    await expect(page.getByRole("status")).toContainText("solved on clue 1 after 1 miss");
  });

  test("future and unknown puzzles are 404s", async ({ request }) => {
    expect((await request.get(`/archive/${number + 1}`)).status()).toBe(404);
    expect((await request.get("/archive/abc")).status()).toBe(404);
  });

  test("old addresses redirect to the canonical page", async ({ request }) => {
    const redirects: [from: string, to: RegExp][] = [
      ["/originle-answer-today", /\/today$/],
      ["/originle-unlimited", /\/play\/unlimited$/],
      ["/play-originle", /\/play$/],
      ["/border-hop", /\/play\/border-hop$/],
      ["/geo-grid", /\/play\/grid$/],
      ["/geogrid-helper", /\/geogrid-solver$/],
      ["/travle-route-finder", /\/travle-solver$/],
      ["/country-solver", /\/solver$/],
      ["/create-challenge", /\/play\/create$/],
      ["/where-am-i-from-game", /\/guess-where-im-from-game$/],
      ["/guess-where-the-person-is-from", /\/guess-where-im-from-game$/],
    ];
    for (const [from, expectedLocation] of redirects) {
      const response = await request.get(from, { maxRedirects: 0 });
      expect(response.status(), `expected 308 redirect for ${from}`).toBe(308);
      expect(response.headers().location).toMatch(expectedLocation);
    }
  });

  test("guess-where-im-from-game embeds the playable daily dossier right above the fold", async ({ page }) => {
    await page.goto("/guess-where-im-from-game");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Guess where someone is from");
    await expect(page.getByText(/Clues\s+1\/8/)).toBeVisible();
    await page.getByRole("button", { name: /^Open Clue 2/ }).click();
    await expect(page.locator('ol[aria-label="Revealed clues"] li')).toHaveCount(2);
    await expect(page.getByRole("heading", { name: "Is this the game you saw?" })).toBeVisible();
  });

  test("confirmed hiatus renders playable /play CTAs without data-originle-pending cache bypass", async ({ request }) => {
    // Live pages with a released puzzle never carry the pending cache-bypass marker.
    const homeHtml = await (await request.get("/")).text();
    expect(homeHtml).not.toContain(PENDING_PUZZLE_MARKER);
    expect(homeHtml).toContain('href="/play"');
    expect(homeHtml).toContain('href="/play/unlimited"');
    expect(homeHtml).toContain('href="/play/create"');

    // Confirmed hiatus state (#31 on 2026-11-04, no new puzzle today) omits data-originle-pending so Cloudflare caches it.
    const hiatusHtml = renderToStaticMarkup(
      createElement(Awaiting, {
        placement: "home",
        state: {
          today: "2026-12-07",
          puzzle: null,
          yesterday: null,
          latestReleased: { number: 31, gameDate: "2026-11-04" },
          ok: true,
        },
      }),
    );
    expect(hiatusHtml).toContain("Originle is on hiatus");
    expect(hiatusHtml).toContain('href="/play"');
    expect(hiatusHtml).toContain('href="/play/unlimited"');
    expect(hiatusHtml).not.toContain(PENDING_PUZZLE_MARKER);

    // Unconfirmed rollover gap still emits data-originle-pending so stale empty pages are never cached.
    const pendingHtml = renderToStaticMarkup(
      createElement(Awaiting, {
        placement: "home",
        state: {
          today: "2026-12-07",
          puzzle: null,
          yesterday: null,
          latestReleased: { number: 32, gameDate: "2026-12-06" },
          ok: true,
        },
      }),
    );
    expect(pendingHtml).toContain(PENDING_PUZZLE_MARKER);
  });
});

test.describe("site files", () => {
  test("sitemap lists the puzzle, play, solver, country, and list pages without noindex challenge URLs", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();
    expect(xml).toContain(`https://originlegame.app/archive/${number}`);
    expect(xml).toContain("https://originlegame.app/how-to-play");
    expect(xml).toContain("https://originlegame.app/originle-score-calculator");
    expect(xml).toContain("https://originlegame.app/originle-solver");
    expect(xml).toContain("https://originlegame.app/guess-where-im-from-game");
    expect(xml).toContain("https://originlegame.app/play");
    expect(xml).toContain("https://originlegame.app/play/unlimited");
    expect(xml).toContain("https://originlegame.app/play/border-hop");
    expect(xml).toContain("https://originlegame.app/play/grid");
    expect(xml).toContain("https://originlegame.app/play/create");
    expect(xml).toContain("https://originlegame.app/solver");
    expect(xml).toContain("https://originlegame.app/travle-solver");
    expect(xml).toContain("https://originlegame.app/geogrid-solver");
    expect(xml).toContain("https://originlegame.app/countries/japan");
    expect(xml).toContain("https://originlegame.app/lists/landlocked-countries-in-europe");
    expect(xml).not.toContain("/play/c/");
  });

  test("previews are closed to crawlers", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /");
    expect((await request.get("/")).headers()["x-robots-tag"]).toContain("noindex");
  });

  test("llms.txt names today's puzzle and the playable, solver, and atlas hubs", async ({ request }) => {
    const text = await (await request.get("/llms.txt")).text();
    expect(text).toContain(`Originle #${number}`);
    expect(text).toContain(`Permanent page for this date: https://originlegame.app/archive/${number}`);
    expect(text).toContain(`Public source: https://originle.io/fixture-${number}/day.js`);
    expect(text).toContain("https://originlegame.app/play");
    expect(text).toContain("https://originlegame.app/solver");
    expect(text).toContain("https://originlegame.app/countries");
    expect(text).toContain("https://originlegame.app/lists");
  });

  test("the admin sync refuses requests without the token", async ({ request }) => {
    // .dev.vars gives the local server a token, so the route exists and must say 401.
    expect((await request.post("/api/admin/sync")).status()).toBe(401);
    expect((await request.post("/api/admin/sync", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401);
    expect((await request.get("/api/admin/sync")).status()).toBe(404);
  });
});
