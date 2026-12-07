import { expect, test, type Locator, type Page } from "@playwright/test";
import { countryByCode } from "../src/lib/countries";
import { pickDailyBorderHopPair } from "../src/lib/game/border-hop";
import { getDailyRarityGrid } from "../src/lib/game/rarity-grid";
import { pickDailyCountryCode } from "../src/lib/game/rng";
import { gameDateAt } from "../src/lib/time/game-day";

const today = gameDateAt(new Date());

async function pickCountry(page: Page, input: Locator, countryName: string, submitLabel?: string) {
  await input.click();
  await input.fill(countryName);
  const firstOption = page.locator('[role="listbox"] [role="option"]').first();
  await expect(firstOption).toContainText(countryName);
  await firstOption.click();
  if (submitLabel) {
    await page.getByRole("button", { name: submitLabel, exact: true }).click();
  }
}

test.describe("playable game suite (/play/*)", () => {
  test("/play loads daily dossier, opens clues, gives distance+compass feedback, records D1 stats, and shows share card + playlist", async ({
    page,
    request,
  }) => {
    const targetCode = pickDailyCountryCode("daily", today);
    const targetCountry = countryByCode(targetCode);
    const wrongCode = targetCode === "JP" ? "BR" : "JP";
    const wrongCountry = countryByCode(wrongCode);
    expect(targetCountry).toBeDefined();
    expect(wrongCountry).toBeDefined();
    if (!targetCountry || !wrongCountry) return;

    await page.goto("/play");
    const clues = page.locator('ol[aria-label="Revealed clues"] li');
    await expect(clues).toHaveCount(1);
    await expect(clues.first()).toContainText("Clue 1");

    // Open Clue #2
    await page.getByRole("button", { name: /^Open Clue 2/ }).click();
    await expect(clues).toHaveCount(2);
    await expect(clues.nth(1)).toContainText("Clue 2");

    // Submit a wrong guess and verify km + 8-point compass arrow feedback
    const guessInput = page.getByRole("combobox", { name: "Guess the country" });
    await pickCountry(page, guessInput, wrongCountry.name, "Submit guess");

    const guessRows = page.locator('[aria-label="Your guesses"] li');
    await expect(guessRows).toHaveCount(1);
    await expect(guessRows.first()).toContainText(wrongCountry.name);
    await expect(guessRows.first()).toContainText(/\d[\d,]* km/);
    await expect(guessRows.first()).toContainText(/[↑↗→↘↓↙←↖]/);

    // Submit the correct country and verify POST /api/game/stats succeeds against real D1
    const statsPostPromise = page.waitForResponse(
      (res) => res.url().includes("/api/game/stats") && res.request().method() === "POST",
    );
    await pickCountry(page, guessInput, targetCountry.name, "Submit guess");
    const statsPostResponse = await statsPostPromise;
    expect(statsPostResponse.status()).toBe(200);
    const postedBody = (await statsPostResponse.json()) as {
      ok: boolean;
      stats: {
        mode: string;
        gameDate: string;
        totalPlays: number;
        avgScore: number;
        buckets: Record<string, number>;
      };
    };
    expect(postedBody.ok).toBe(true);
    expect(postedBody.stats.mode).toBe("daily");
    expect(postedBody.stats.gameDate).toBe(today);
    expect(postedBody.stats.totalPlays).toBeGreaterThanOrEqual(1);

    // Verify GET /api/game/stats returns persisted stats from D1
    const statsGetResponse = await request.get(
      `/api/game/stats?mode=daily&date=${today}&score=8500`,
    );
    expect(statsGetResponse.status()).toBe(200);
    const fetchedStats = (await statsGetResponse.json()) as {
      mode: string;
      gameDate: string;
      totalPlays: number;
      avgScore: number;
      buckets: Record<string, number>;
      percentile: number | null;
    };
    expect(fetchedStats.mode).toBe("daily");
    expect(fetchedStats.gameDate).toBe(today);
    expect(fetchedStats.totalPlays).toBeGreaterThanOrEqual(1);
    expect(Object.keys(fetchedStats.buckets).length).toBeGreaterThanOrEqual(1);
    expect(typeof fetchedStats.avgScore).toBe("number");
    expect(typeof fetchedStats.percentile).toBe("number");

    // Check passport reveal, spoiler-free share card, and playlist navigation
    const resultRegion = page.getByRole("region", { name: "Round result" });
    await expect(resultRegion.locator(".stamp")).toContainText(targetCountry.name);
    const sharePre = resultRegion.locator("pre");
    await expect(sharePre).toContainText("Passport Dossier");
    await expect(sharePre).not.toContainText(targetCountry.name);
    await expect(resultRegion.getByRole("button", { name: "Copy share card" })).toBeVisible();

    const playlistNav = page.getByRole("navigation", { name: "Daily 3-minute geography playlist" });
    await expect(playlistNav).toContainText("1/3 stamped");
    await expect(playlistNav.locator('a[href="/play/border-hop"]').first()).toBeVisible();
    await expect(playlistNav.locator('a[href="/play/grid"]').first()).toBeVisible();
  });

  test("/play/unlimited supports continent filtering and launching a fresh round", async ({ page }) => {
    await page.goto("/play/unlimited");
    await expect(page.locator('ol[aria-label="Revealed clues"] li')).toHaveCount(1);

    await page.getByLabel("Region").selectOption("Europe");
    await expect(page.getByText("Unlimited Round #2 · Europe")).toBeVisible();
    await page.getByRole("button", { name: "Reveal answer" }).click();

    const resultRegion = page.getByRole("region", { name: "Round result" });
    await expect(resultRegion).toContainText("Continent: Europe");

    await resultRegion.getByRole("button", { name: "Next random country →" }).click();
    await expect(page.getByText("Unlimited Round #3 · Europe")).toBeVisible();
    await expect(page.locator('ol[aria-label="Revealed clues"] li')).toHaveCount(1);
  });

  test("/play/food, /play/language, and /play/silhouette load cleanly with silhouette SVG rendered", async ({
    page,
  }) => {
    await page.goto("/play/food");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Food/i);
    await expect(page.locator('ol[aria-label="Revealed clues"] li')).toHaveCount(1);

    await page.goto("/play/language");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Language/i);
    await expect(page.locator('ol[aria-label="Revealed clues"] li')).toHaveCount(1);

    await page.goto("/play/silhouette");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Silhouette/i);
    const svg = page.locator('svg[role="img"][aria-label="Mystery country map silhouette"]');
    await expect(svg).toBeVisible();
    const pathD = await svg.locator("path").getAttribute("d");
    expect(pathD?.length ?? 0).toBeGreaterThan(20);
  });

  test("/play/border-hop accepts a valid neighbor hop and updates the live path chain", async ({ page }) => {
    const pair = pickDailyBorderHopPair(today);
    const firstHopCode = pair.optimalPath[1];
    const firstHopCountry = countryByCode(firstHopCode);
    expect(firstHopCountry).toBeDefined();
    if (!firstHopCountry) return;

    await page.goto("/play/border-hop");
    const hopInput = page.getByRole("combobox", { name: "Add a country to your border chain" });
    await pickCountry(page, hopInput, firstHopCountry.name, "Add hop");

    const hopsList = page.locator('ul[aria-label="Guessed border hops"] li');
    await expect(hopsList).toHaveCount(1);
    await expect(hopsList.first()).toContainText(firstHopCountry.name);
    await expect(hopsList.first()).toContainText("On shortest route");
    await expect(hopsList.first()).toContainText(/Linked to start|Bridged!/);
  });

  test("/play/grid selects a cell, places a valid matching country, and fills the square cleanly", async ({
    page,
  }) => {
    const board = getDailyRarityGrid(today);
    const targetCellIndex = 1;
    const validCode = board.cells[targetCellIndex].validCodes[0];
    const validCountry = countryByCode(validCode);
    expect(validCountry).toBeDefined();
    if (!validCountry) return;

    await page.goto("/play/grid");
    const grid = page.getByRole("grid", { name: "3 by 3 geography rarity grid" });
    const targetCellButton = grid.getByRole("button").nth(targetCellIndex);
    await targetCellButton.click();

    const pickerInput = page.getByPlaceholder("Type a country for this square…");
    await pickCountry(page, pickerInput, validCountry.name, "Place country");

    await expect(page.getByText("Cells filled: 1/9")).toBeVisible();
    await expect(targetCellButton).toBeDisabled();
    await expect(targetCellButton).toContainText(validCountry.name);
  });

  test("/play/create publishes a D1 friend challenge and /play/c/[id] plays and records friend stats", async ({
    page,
    request,
  }) => {
    const dossiersLoaded = page.waitForResponse(
      (res) => res.url().endsWith("/data/dossiers.json") && res.status() === 200,
    );
    await page.goto("/play/create");
    await dossiersLoaded;

    const countryInput = page.getByRole("combobox", { name: "Secret answer country" });
    await pickCountry(page, countryInput, "Portugal");

    // Auto-populated clues should be filled from Portugal's dossier
    await expect(page.getByLabel("Clue 1 description")).not.toHaveValue("");
    await page.getByLabel("Your nickname (shown to friends)").fill("Tester Maya");

    const createResponsePromise = page.waitForResponse(
      (res) => res.url().endsWith("/api/game/challenges") && res.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Create shareable challenge" }).click();

    const createResponse = await createResponsePromise;
    expect(createResponse.status()).toBe(201);
    const created = (await createResponse.json()) as { id: string; path: string };
    expect(created.id).toMatch(/^[a-z0-9]{8}$/);
    expect(created.path).toBe(`/play/c/${created.id}`);

    const readyRegion = page.getByRole("region", { name: "Challenge link ready" });
    await expect(readyRegion).toContainText(created.path);

    // Friend challenge pages must be marked noindex
    const challengeHtml = await (await request.get(created.path)).text();
    expect(challengeHtml).toContain("noindex");

    // Visit generated /play/c/[id] URL and solve it
    await readyRegion.getByRole("link", { name: "Preview challenge →" }).click();
    await expect(page).toHaveURL(new RegExp(`${created.path}$`));
    await expect(page.getByText("Guess where Tester Maya is from")).toBeVisible();
    await expect(page.locator('ol[aria-label="Friend challenge clues"] li')).toHaveCount(1);

    const resultPostPromise = page.waitForResponse(
      (res) =>
        res.url().endsWith(`/api/game/challenges/${created.id}/result`) &&
        res.request().method() === "POST",
    );
    const guessInput = page.getByRole("combobox", { name: "Guess Tester Maya's country" });
    await pickCountry(page, guessInput, "Portugal", "Submit guess");

    const resultPostResponse = await resultPostPromise;
    expect(resultPostResponse.status()).toBe(200);
    const updatedStats = (await resultPostResponse.json()) as {
      plays: number;
      solves: number;
      avgScore: number;
    };
    expect(updatedStats.plays).toBe(1);
    expect(updatedStats.solves).toBe(1);
    expect(updatedStats.avgScore).toBeGreaterThan(0);

    await expect(page.getByRole("region", { name: "Challenge result" })).toContainText(
      "1 friend played · 100% solved",
    );
  });
});
