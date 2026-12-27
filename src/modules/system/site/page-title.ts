import { z } from "zod";

import { DEFAULT_SITE } from "./site-defaults";

const layoutData = z.object({ site: z.object({ name: z.string() }) });

type Matches = readonly { routeId: string; loaderData?: unknown }[];

/** The shop's name in a route's `head`, from what the storefront layout loaded. */
export function siteNameFrom(matches: Matches): string {
  const layout = matches.find(({ routeId }) => routeId === "/_frontend");
  const { data } = layoutData.safeParse(layout?.loaderData);

  // The layout's data is missing when it failed to load
  return data?.site.name ?? DEFAULT_SITE.name;
}

/** A storefront page's title, ending in the shop's name. */
export const pageTitle = (matches: Matches, title: string) =>
  `${title} · ${siteNameFrom(matches)}`;
