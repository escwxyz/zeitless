import {
  FunnelSimpleIcon,
  GridFourIcon,
  ListBulletsIcon,
  RowsIcon,
} from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { useSetAtom } from "jotai";

import { filterOpenAtom } from "@/atoms/ui";
import { ActiveFilters } from "@/components/shop/active-filters";
import { cn } from "@/lib/utils";

export type CatalogueView = "gallery" | "editorial" | "index";

interface CategoryOption {
  value: string;
  label: string;
}

export function CatalogueToolbar({
  categories,
  activeCategory,
  activeFilterCount,
  view,
  onViewChange,
}: {
  categories: readonly CategoryOption[];
  activeCategory: string | undefined;
  activeFilterCount: number;
  view: CatalogueView;
  onViewChange: (next: string | null) => void;
}) {
  const openFilter = useSetAtom(filterOpenAtom);

  return (
    <div className="border-hairline flex flex-col gap-4 border-y py-3.5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <nav
          aria-label="Quick category filters"
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto py-0.5"
        >
          <Link
            aria-current={activeCategory === undefined ? "true" : undefined}
            className={cn(
              "inline-flex min-h-9 shrink-0 items-center border px-3 text-xs font-medium transition-colors",
              activeCategory === undefined
                ? "border-ink bg-ink text-surface-elevated"
                : "border-hairline text-ink-secondary hover:border-hairline-strong hover:text-ink"
            )}
            search={(previous) => ({
              ...previous,
              category: undefined,
              page: undefined,
            })}
            to="/"
          >
            All
          </Link>
          {categories.slice(0, 7).map((category) => {
            const active = activeCategory === category.value;

            return (
              <Link
                aria-current={active ? "true" : undefined}
                className={cn(
                  "inline-flex min-h-9 shrink-0 items-center border px-3 text-xs font-medium transition-colors",
                  active
                    ? "border-ink bg-ink text-surface-elevated"
                    : "border-hairline text-ink-secondary hover:border-hairline-strong hover:text-ink"
                )}
                key={category.value}
                search={(previous) => ({
                  ...previous,
                  page: undefined,
                  category: active ? undefined : category.value,
                })}
                to="/"
              >
                {category.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center justify-between gap-3 md:justify-end">
          <button
            className="eyebrow border-hairline-strong text-ink hover:bg-surface-subtle inline-flex min-h-10 items-center gap-2 border px-3.5 transition-colors"
            onClick={() => {
              openFilter(true);
            }}
            type="button"
          >
            <FunnelSimpleIcon aria-hidden="true" className="size-3.5" />
            <span>Filters</span>
            {activeFilterCount > 0 ? (
              <span className="meta-mono bg-ink text-surface-elevated inline-flex size-5 items-center justify-center text-xs">
                {activeFilterCount}
              </span>
            ) : null}
          </button>

          <SegmentedControl
            aria-label="Catalogue layout"
            onValueChange={onViewChange}
            value={view}
          >
            <SegmentedControlIndicator />
            <SegmentedControlItem value="gallery">
              <GridFourIcon aria-hidden="true" className="size-3.5" />
              <span className="max-sm:sr-only">Gallery</span>
            </SegmentedControlItem>
            <SegmentedControlItem value="editorial">
              <RowsIcon aria-hidden="true" className="size-3.5" />
              <span className="max-sm:sr-only">Editorial</span>
            </SegmentedControlItem>
            <SegmentedControlItem value="index">
              <ListBulletsIcon aria-hidden="true" className="size-3.5" />
              <span className="max-sm:sr-only">Index</span>
            </SegmentedControlItem>
          </SegmentedControl>
        </div>
      </div>

      <ActiveFilters to="/" />
    </div>
  );
}
