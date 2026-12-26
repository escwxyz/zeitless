import { z } from "zod";

import { formParser } from "@/lib/form";
import { flagParam, pageParam } from "@/lib/search-params";

// Anyone can edit or mangle a URL. A search param that makes no sense is dropped, so the page still
// opens instead of failing.

export const dropSearch = z.object({
  page: pageParam,
});

/** The filters a Customer can browse Pieces by, as search params. */
export const catalogueFilters = dropSearch.extend({
  brand: z.string().optional().catch(undefined),
  category: z.string().optional().catch(undefined),
  style: z.string().optional().catch(undefined),
  season: z
    .string()
    .regex(/^\d{4}(?:ss|aw)$/u)
    .optional()
    .catch(undefined),
  era: z.string().optional().catch(undefined),
  size: z.string().optional().catch(undefined),
  condition: z
    .enum(["deadstock", "like-new", "good", "worn"])
    .optional()
    .catch(undefined),
  fit: z.enum(["menswear", "womenswear", "unisex"]).optional().catch(undefined),
  /** The archive of Sold and Retired Pieces is shown on request. */
  archive: flagParam,
});

export type CatalogueFilters = z.infer<typeof catalogueFilters>;

/** An empty Size Label clears the filter. */
export const parseSizeForm = formParser({
  size: z
    .string()
    .trim()
    .transform((size) => (size === "" ? undefined : size)),
});
