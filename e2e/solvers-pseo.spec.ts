import { expect, test } from "@playwright/test";

test.describe("multi-game geography solvers", () => {
  test("/solver hub links to all 5 specialized solvers", async ({ page }) => {
    await page.goto("/solver");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Geography game solvers");
    for (const href of [
      "/globle-solver",
      "/worldle-solver",
      "/travle-solver",
      "/geogrid-solver",
      "/originle-solver",
    ]) {
      await expect(page.locator(`main a[href="${href}"]`).first()).toBeVisible();
    }
  });

  test("/globle-solver triangulates border distances across guesses", async ({ page }) => {
    await page.goto("/globle-solver");
    await page.getByRole("button", { name: "France (0 km) + Poland (0 km)" }).click();
    const results = page.getByRole("region", { name: "Matching countries" });
    await expect(results.getByRole("heading", { name: /Germany/ })).toBeVisible();
  });

  test("/worldle-solver filters by miles + compass direction arrow", async ({ page }) => {
    await page.goto("/worldle-solver");
    await page.getByRole("group", { name: "Distance unit" }).getByRole("button", { name: "miles" }).click();
    await page.getByLabel("Guessed country #1").selectOption("FR");
    await page.getByLabel("Distance (mi)").fill("20");
    await page
      .getByRole("group", { name: "Compass direction for guess 1" })
      .getByRole("button", { name: /N$/ })
      .click();
    await page.getByRole("button", { name: "Find matching countries" }).click();

    const results = page.getByRole("region", { name: "Matching countries" });
    await expect(results).toBeVisible();
    await expect(results).toContainText(/\bmi\b/);
    await expect(results.getByRole("heading", { name: /United Kingdom|Belgium/ }).first()).toBeVisible();
  });

  test("/travle-solver finds the shortest land-border route from Portugal to Germany", async ({ page }) => {
    await page.goto("/travle-solver");
    await page.getByLabel("Start country").selectOption("PT");
    await page.getByLabel("Destination country").selectOption("DE");
    await page.getByRole("button", { name: "Find shortest border route" }).click();

    await expect(page.getByRole("status")).toContainText("2 intermediate guesses needed");
    const routeList = page.locator('ol[aria-label="Shortest land-border route"] li');
    await expect(routeList).toHaveCount(4);
    await expect(routeList.nth(0)).toContainText("Portugal");
    await expect(routeList.nth(1)).toContainText("Spain");
    await expect(routeList.nth(2)).toContainText("France");
    await expect(routeList.nth(3)).toContainText("Germany");
  });

  test("/geogrid-solver applies the Landlocked in Europe preset accurately", async ({ page }) => {
    await page.goto("/geogrid-solver");
    await page.getByRole("button", { name: "Landlocked in Europe" }).click();

    const results = page.getByRole("region", { name: "Matching countries by trait" });
    await expect(results.getByRole("heading", { name: /Austria/ })).toBeVisible();
    await expect(results.getByRole("heading", { name: /Switzerland/ })).toBeVisible();
    await expect(results.getByRole("heading", { name: /Liechtenstein/ })).toBeVisible();
    await expect(results.getByRole("heading", { name: /France/ })).toHaveCount(0);
  });
});

test.describe("country atlas, quiz lists, and 2026 discovery hub", () => {
  test("/countries directory and /countries/japan profile render borders, closest 10, silhouette, and play CTAs", async ({
    page,
  }) => {
    await page.goto("/countries");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("197 country geography cheat-sheets");
    await expect(page.locator('main a[href="/countries/japan"]').first()).toBeVisible();

    await page.goto("/countries/japan");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Japan");
    await expect(page.getByRole("heading", { name: "Land borders (0)" })).toBeVisible();
    await expect(page.getByText("Japan has no land borders.")).toBeVisible();

    // Top 10 closest non-bordering countries table
    const closestSection = page.locator('section[aria-labelledby="closest-countries"]');
    await expect(closestSection.locator("tbody tr")).toHaveCount(10);
    await expect(closestSection.locator("tbody tr").first()).toContainText(/\d[\d,]* km/);

    // Silhouette SVG loads cleanly from /data/silhouettes.json
    const svg = page.locator('svg[role="img"][aria-label="Map silhouette outline of Japan"]');
    await expect(svg).toBeVisible();
    const pathD = await svg.locator("path").getAttribute("d");
    expect(pathD?.length ?? 0).toBeGreaterThan(20);

    // Play CTA links present
    await expect(page.locator('main a[href="/play/silhouette"]').first()).toBeVisible();
    await expect(page.locator('main a[href="/play/unlimited"]').first()).toBeVisible();
    await expect(page.locator('main a[href="/play/grid"]').first()).toBeVisible();
  });

  test("/lists hub and /lists/landlocked-countries-in-europe interactive Quiz Yourself mode work cleanly", async ({
    page,
  }) => {
    await page.goto("/lists");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Geography & GeoGrid quiz lists");
    await expect(
      page.locator('main a[href="/lists/landlocked-countries-in-europe"]').first(),
    ).toBeVisible();

    await page.goto("/lists/landlocked-countries-in-europe");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Landlocked countries in Europe/i);

    // Switch to interactive "Quiz Yourself" mode
    await page.getByRole("button", { name: "Quiz Yourself (Hide Names)" }).click();
    const counter = page.locator('p[aria-live="polite"]').filter({ hasText: /\/ \d+ found/ });
    await expect(counter).toContainText(/^0 \/ \d+ found$/);

    // Typing "Austria" auto-locks and increments found counter
    await page.getByLabel("Type a country name").fill("Austria");
    await expect(counter).toContainText(/^1 \/ \d+ found$/);
    await expect(page.getByRole("status")).toContainText(/Matched .*Austria/i);
  });

  test("/games-like-originle showcases /play at top alongside 2026 rising games", async ({ page }) => {
    await page.goto("/games-like-originle");
    for (const href of ["/play", "/play/unlimited", "/play/border-hop", "/play/grid", "/play/create"]) {
      await expect(page.locator(`main a[href="${href}"]`).first()).toBeVisible();
    }
    await expect(page.getByText("Stampdle", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("Wherio", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("Letsdle", { exact: false }).first()).toBeVisible();
  });
});
