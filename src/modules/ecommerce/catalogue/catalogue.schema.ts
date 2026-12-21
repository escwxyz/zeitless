import { z } from "zod";

import { formParser } from "@/lib/form";

export const dropSearch = z.object({ page: z.int().positive().optional() });

/** The filters a Customer can browse Pieces by, as search params. */
export const catalogueFilters = dropSearch.extend({
  brand: z.string().optional(),
  category: z.string().optional(),
  style: z.string().optional(),
  season: z
    .string()
    .regex(/^\d{4}(?:ss|aw)$/u)
    .optional(),
  era: z.string().optional(),
  size: z.string().optional(),
  condition: z.enum(["deadstock", "like-new", "good", "worn"]).optional(),
  fit: z.enum(["menswear", "womenswear", "unisex"]).optional(),
  /** The archive of Sold and Retired Pieces is shown on request. */
  archive: z.boolean().optional(),
});

export type CatalogueFilters = z.infer<typeof catalogueFilters>;

/** An empty Size Label clears the filter. */
export const parseSizeForm = formParser({
  size: z
    .string()
    .trim()
    .transform((size) => (size === "" ? undefined : size)),
});
