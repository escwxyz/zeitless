import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { catalogueFilters, dropSearch } from "./catalogue.schema";

export { catalogueFilters, dropSearch } from "./catalogue.schema";

export type { CatalogueFilters } from "./catalogue.schema";

export const getCatalogue = createServerFn({ method: "GET" })
  .validator(catalogueFilters)
  .handler(async ({ data }) => {
    const { visitorCatalogue } = await import("./visitor-catalogue.server");

    const catalogue = await visitorCatalogue();

    return await catalogue.browse(data);
  });

export const getPiece = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string() }))
  .handler(async ({ data }) => {
    const { visitorCatalogue } = await import("./visitor-catalogue.server");

    const catalogue = await visitorCatalogue();

    return await catalogue.piece(data.slug);
  });

export const getDrop = createServerFn({ method: "GET" })
  .validator(dropSearch.extend({ slug: z.string() }))
  .handler(async ({ data }) => {
    const { visitorCatalogue } = await import("./visitor-catalogue.server");

    const catalogue = await visitorCatalogue();

    return await catalogue.drop(data.slug, data.page);
  });

/** The Cart's Pieces, as the visitor sees them now. */
export const getCartPieces = createServerFn({ method: "GET" })
  .validator(z.object({ ids: z.array(z.string()).max(50) }))
  .handler(async ({ data: { ids } }) => {
    const { visitorCatalogue } = await import("./visitor-catalogue.server");

    const catalogue = await visitorCatalogue();

    return await catalogue.cart(ids);
  });
