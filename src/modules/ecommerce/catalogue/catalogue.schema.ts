import { z } from "zod";

import { formParser } from "@/lib/form";

// Anyone can edit or mangle a URL. A search param that makes no sense is dropped, so the page still
// opens instead of failing.

export const dropSearch = z.object({
  page: z.int().positive().optional().catch(undefined),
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
  archive: z.boolean().optional().catch(undefined),
});

export type CatalogueFilters = z.infer<typeof catalogueFilters>;

/** An empty Size Label clears the filter. */
export const parseSizeForm = formParser({
  size: z
    .string()
    .trim()
    .transform((size) => (size === "" ? undefined : size)),
});
