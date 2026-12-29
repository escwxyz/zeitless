/**
 * What crawlers may fetch. Private pages such as an Order's aren't listed: they carry a `noindex`
 * tag, which a crawler only sees if it may open them. `/_serverFn` stays open too, because pages
 * load their data from it when a search engine renders them.
 */
export const robotsTxt = (siteUrl: string): string =>
  [
    "User-agent: *",
    "Disallow: /admin",
    "Disallow: /api/",
    "",
    `Sitemap: ${new URL("/sitemap.xml", siteUrl).href}`,
    "",
  ].join("\n");
