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
    logo: absoluteUrl("/favicon-96x96.png"),
  };

  return [website, organization];
}
