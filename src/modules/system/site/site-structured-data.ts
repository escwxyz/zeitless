import type { Organization, Thing, WebSite, WithContext } from "schema-dts";

import type { SeoSite } from "./seo";

/** The shop itself, as search engines read it from the home page. */
export function siteStructuredData({
  name,
  description,
  absoluteUrl,
}: SeoSite): WithContext<Thing>[] {
  const url = absoluteUrl("/");

  const website: WithContext<WebSite> = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    description,
    url,
  };

  const organization: WithContext<Organization> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name,
    url,
    // Search engines want at least 112×112
    logo: absoluteUrl("/web-app-manifest-512x512.png"),
  };

  return [website, organization];
}
