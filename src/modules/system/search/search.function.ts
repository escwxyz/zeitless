import { createServerFn } from "@tanstack/react-start";

import { siteSearch } from "./search.schema";

/** Pieces for sale, Brands and Articles matching a query, or suggestions for an empty one. */
export const searchSite = createServerFn({ method: "GET" })
  .validator(siteSearch)
  .handler(async ({ data }) => {
    const [{ createSearch }, { shopPayload }, { visitorCurrency }] =
      await Promise.all([
        import("./search.server"),
        import("@/lib/payload.server"),
        import("@/modules/ecommerce/pricing/visitor-currency.server"),
      ]);

    const payload = await shopPayload();
    const search = createSearch(payload, await visitorCurrency(payload));

    return await search.find(data.query);
  });

export type SearchResults = Awaited<ReturnType<typeof searchSite>>;
