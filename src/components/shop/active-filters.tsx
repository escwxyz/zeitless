import { XIcon } from "@phosphor-icons/react";
import { getRouteApi, Link, useSearch } from "@tanstack/react-router";
import { useSetAtom } from "jotai";

import { filterOpenAtom } from "@/atoms/ui";
import type { CatalogueFilters } from "@/modules/ecommerce/catalogue/catalogue.schema";
import { flattenCategories } from "@/modules/ecommerce/catalogue/category-tree";

import { FILTER_NAMES } from "./filter-palette";

const layout = getRouteApi("/_frontend");

const NAMES = {
  brand: "Brand",
  category: "Category",
  style: "Style",
  era: "Era",
  season: "Season",
  size: "Size",
  condition: "Condition",
  fit: "Fit",
} satisfies Record<(typeof FILTER_NAMES)[number], string>;

const TAXONOMIES = new Set(["brand", "category", "style"]);

export function ActiveFilters({ to }: { to: "/shop" | "/archive" }) {
  const search: Partial<CatalogueFilters> = useSearch({ strict: false });
  const { facets } = layout.useLoaderData();
  const openFilter = useSetAtom(filterOpenAtom);

  const labelOf = (name: string, value: string) =>
    (TAXONOMIES.has(name)
      ? [
          ...facets.brands,
          ...flattenCategories(facets.categories),
          ...facets.styles,
        ].find((option) => option.value === value)?.label
      : undefined) ?? value.replaceAll("-", " ");

  const active = FILTER_NAMES.flatMap((name) => {
    const value = search[name];

    return value === undefined ? [] : [{ name, value }];
  });

  if (active.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {active.map(({ name, value }) => (
        <Link
          aria-label={`Remove filter ${NAMES[name]}: ${labelOf(name, value)}`}
          className="border-ink bg-ink text-surface-elevated inline-flex min-h-8 items-center gap-2 border px-2.5 text-xs font-medium transition-opacity hover:opacity-85"
          key={name}
          search={(previous: Partial<CatalogueFilters>) => ({
            ...previous,
            page: undefined,
            [name]: undefined,
          })}
          to={to}
        >
          <span className="opacity-65">{NAMES[name]}</span>
          <span className="capitalize">{labelOf(name, value)}</span>
          <XIcon aria-hidden="true" className="size-3" />
        </Link>
      ))}
      <Link
        className="eyebrow text-ink-muted hover:text-ink inline-flex min-h-8 items-center px-1.5 transition-colors"
        search={{}}
        to={to}
      >
        Clear all
      </Link>
      <button
        className="eyebrow border-hairline text-ink-secondary hover:border-hairline-strong hover:text-ink inline-flex min-h-8 items-center gap-1.5 border px-2.5 transition-colors"
        onClick={() => {
          openFilter(true);
        }}
        type="button"
      >
        More filters
      </button>
    </div>
  );
}
