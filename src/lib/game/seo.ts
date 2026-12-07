import { SITE, absoluteUrl } from "@/lib/seo/site";

/** Build schema.org VideoGame + WebApplication JSON-LD for original /play/* games. */
export function playGameJsonLd(input: {
  name: string;
  path: string;
  description: string;
  genre?: string[];
}): Record<string, unknown> {
  const url = absoluteUrl(input.path);
  return {
    "@context": "https://schema.org",
    "@type": ["VideoGame", "WebApplication"],
    "@id": `${url}#game`,
    name: input.name,
    url,
    description: input.description,
    genre: input.genre ?? ["Geography", "Trivia", "Daily puzzle"],
    gamePlatform: "Web browser",
    applicationCategory: "GameApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    inLanguage: "en",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    isPartOf: { "@id": `${SITE.origin}/#website` },
    publisher: { "@id": `${SITE.origin}/#organization` },
  };
}
