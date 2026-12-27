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
import { categoryPath } from "@/modules/ecommerce/catalogue/category-tree";
import type { CategoryNode } from "@/modules/ecommerce/catalogue/category-tree";

export type CatalogueView = "gallery" | "editorial" | "index";

function CategoryChip({
  category,
  selected,
  current,
  children,
}: {
  /** The filter the chip sets. None clears it. */
  category: string | undefined;
  /** It is, or contains, the Category being browsed. */
  selected: boolean;
  current: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      aria-current={current ? "true" : undefined}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center border px-3 text-xs font-medium transition-colors sm:min-h-9",
        selected
          ? "border-ink bg-ink text-surface-elevated"
          : "border-hairline text-ink-secondary hover:border-hairline-strong hover:text-ink"
      )}
      search={(previous) => ({ ...previous, category, page: undefined })}
      to="/shop"
    >
      {children}
    </Link>
  );
}

/** One row of Categories per level: the top one, then what is under each Category being browsed. */
function CategoryChips({
  categories,
  activeCategory,
}: {
  categories: readonly CategoryNode[];
  activeCategory: string | undefined;
}) {
  const path = categoryPath(categories, activeCategory);

  const rows = [
    { parent: undefined, options: categories },
    ...path.map((parent) => ({ parent, options: parent.children })),
  ].filter(({ options }) => options.length > 0);

  return (
    <nav aria-label="Categories" className="flex min-w-0 flex-col gap-1.5">
      {rows.map(({ parent, options }) => (
        <div
          className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 py-0.5 sm:-mx-5 sm:px-5 md:mx-0 md:px-0"
          key={parent?.value ?? ""}
        >
          <CategoryChip
            category={parent?.value}
            current={activeCategory === parent?.value}
            selected={activeCategory === parent?.value}
          >
            {parent === undefined ? "All" : `All ${parent.label}`}
          </CategoryChip>
          {options.map(({ value, label }) => (
            <CategoryChip
              category={value}
              current={activeCategory === value}
              key={value}
              selected={path.some((step) => step.value === value)}
            >
              {label}
            </CategoryChip>
          ))}
        </div>
      ))}
    </nav>
  );
}

export function CatalogueToolbar({
  categories,
  activeCategory,
  activeFilterCount,
  view,
  onViewChange,
}: {
  categories: readonly CategoryNode[];
  activeCategory: string | undefined;
  activeFilterCount: number;
  view: CatalogueView;
  onViewChange: (next: string | null) => void;
}) {
  const openFilter = useSetAtom(filterOpenAtom);

  return (
    <div className="border-hairline flex flex-col gap-4 border-y py-3.5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <CategoryChips
          activeCategory={activeCategory}
          categories={categories}
        />

        <div className="flex items-center justify-between gap-3 md:justify-end">
          <button
            className="eyebrow border-hairline-strong text-ink hover:bg-surface-subtle inline-flex min-h-11 items-center gap-2 border px-3.5 transition-colors sm:min-h-10"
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

      <ActiveFilters to="/shop" />
    </div>
  );
}
