import { useParams } from "@tanstack/react-router";

import type { CatalogueFilters } from "@/modules/ecommerce/catalogue/catalogue.schema";

export type FilterName = Exclude<keyof CatalogueFilters, "page" | "archive">;

export const FILTER_NAMES: readonly FilterName[] = [
  "brand",
  "category",
  "style",
  "era",
  "season",
  "size",
  "condition",
  "fit",
];

/** The Brand whose page this is, if it is one. */
export function useBrandSlug() {
  return useParams({ from: "/_frontend/brands/$slug", shouldThrow: false })
    ?.slug;
}
