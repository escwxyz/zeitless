import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import {
  getRouteApi,
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ui-sdk/react/drawer";
import { Toggle } from "@ui-sdk/react/toggle";
import { useAtom } from "jotai";
import { useState } from "react";

import { filterOpenAtom } from "@/atoms/ui";
import { cn } from "@/lib/utils";
import {
  brandSlugs,
  catalogueFilters,
  parseSizeForm,
  toggleBrand,
} from "@/modules/ecommerce/catalogue/catalogue.schema";
import type { CatalogueFilters } from "@/modules/ecommerce/catalogue/catalogue.schema";
import { flattenCategories } from "@/modules/ecommerce/catalogue/category-tree";

const layout = getRouteApi("/_frontend");

type FilterName = Exclude<keyof CatalogueFilters, "page" | "archive">;

interface Option {
  value: string;
  label: string;
}

const CONDITIONS: Option[] = [
  { value: "deadstock", label: "Deadstock" },
  { value: "like-new", label: "Like new" },
  { value: "good", label: "Good" },
  { value: "worn", label: "Worn" },
];

const FITS: Option[] = [
  { value: "menswear", label: "Menswear" },
  { value: "womenswear", label: "Womenswear" },
  { value: "unisex", label: "Unisex" },
];

const ERAS: Option[] = [
  "Pre-1970s",
  "1970s",
  "1980s",
  "1990s",
  "Y2K",
  "2010s",
  "2020s",
].map((era) => ({ value: era, label: era }));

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

function useFilterTarget() {
  const { pathname } = useLocation();

  return pathname.startsWith("/archive") ? "/archive" : "/shop";
}

export function useBrandSlug() {
  return useParams({ from: "/_frontend/brands/$slug", shouldThrow: false })
    ?.slug;
}

function ChipGroup({
  name,
  label,
  options,
  query,
}: {
  name: FilterName;
  label: string;
  options: readonly Option[];
  query: string;
}) {
  const search: Partial<CatalogueFilters> = useSearch({ strict: false });
  const to = useFilterTarget();
  const navigate = useNavigate();
  const slug = useBrandSlug();

  // This drawer lives above the listing routes, where the query is still unvalidated.
  const selectedBrands =
    name === "brand"
      ? brandSlugs(slug ?? catalogueFilters.shape.brand.parse(search.brand))
      : [];

  const shown = options.filter((option) =>
    option.label.toLowerCase().includes(query.toLowerCase())
  );

  if (shown.length === 0) {
    return null;
  }

  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="eyebrow text-ink-muted mb-1">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {shown.map((option) => {
          const active =
            name === "brand"
              ? selectedBrands.includes(option.value)
              : search[name] === option.value;

          const className = cn(
            "inline-flex min-h-11 items-center gap-1.5 border px-3 text-xs font-medium transition-colors sm:min-h-9",
            active
              ? "border-ink bg-ink text-surface-elevated"
              : "border-hairline bg-surface text-ink-secondary hover:border-hairline-strong hover:text-ink"
          );

          const content = (
            <>
              <span>{option.label}</span>
              {active ? <XIcon aria-hidden="true" className="size-3" /> : null}
            </>
          );

          if (name === "brand") {
            return (
              <Toggle
                className={className}
                key={option.value}
                onPressedChange={() => {
                  void navigate({
                    to,
                    search: (previous: Partial<CatalogueFilters>) => ({
                      ...previous,
                      brand: toggleBrand(
                        slug ??
                          catalogueFilters.shape.brand.parse(previous.brand),
                        option.value
                      ),
                      page: undefined,
                    }),
                  });
                }}
                pressed={active}
              >
                {content}
              </Toggle>
            );
          }

          return (
            <Link
              aria-current={active ? "true" : undefined}
              className={className}
              key={option.value}
              search={(previous: Partial<CatalogueFilters>) => ({
                ...previous,
                page: undefined,
                [name]: active ? undefined : option.value,
              })}
              to="."
            >
              {content}
            </Link>
          );
        })}
      </div>
    </fieldset>
  );
}

function SizeField({ onApplied }: { onApplied: () => void }) {
  const search: Partial<CatalogueFilters> = useSearch({ strict: false });
  const navigate = useNavigate();

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const form = parseSizeForm(new FormData(event.currentTarget));

        if (form.success) {
          void navigate({
            to: ".",
            search: (previous: Partial<CatalogueFilters>) => ({
              ...previous,
              page: undefined,
              size: form.data.size,
            }),
          });
          onApplied();
        }
      }}
    >
      <label className="eyebrow text-ink-muted" htmlFor="filter-size">
        Size Label
      </label>
      <div className="flex gap-2">
        <input
          className="editorial-input"
          defaultValue={search.size}
          id="filter-size"
          key={search.size}
          name="size"
          placeholder="e.g. M, 32/32, EU 43"
        />
        <button className="btn-secondary btn-sm shrink-0" type="submit">
          Apply
        </button>
      </div>
    </form>
  );
}

export function FilterPalette() {
  const [open, setOpen] = useAtom(filterOpenAtom);
  const { facets } = layout.useLoaderData();
  const [query, setQuery] = useState("");
  const to = useFilterTarget();

  return (
    <Drawer
      onOpenChange={(next) => {
        setOpen(next);

        if (!next) {
          setQuery("");
        }
      }}
      open={open}
      side="right"
    >
      <DrawerBackdrop />
      <DrawerContent className="flex h-dvh w-full max-w-[460px] flex-col border-l shadow-2xl">
        <div className="border-hairline flex items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-0.5">
            <DrawerTitle className="eyebrow text-ink">
              {to === "/archive" ? "Filter Archive" : "Filter Catalogue"}
            </DrawerTitle>
            <DrawerDescription className="text-ink-muted text-xs">
              Refine by Brand, Category, Style, Era, Condition, Fit, or Size
              Label.
            </DrawerDescription>
          </div>
          <DrawerClose
            aria-label="Close Filters"
            className="text-ink-secondary hover:text-ink inline-flex size-11 items-center justify-center transition-colors"
          >
            <XIcon aria-hidden="true" className="size-4" />
          </DrawerClose>
        </div>

        <div className="border-hairline bg-surface flex items-center gap-2.5 border-b px-5 py-2 sm:px-6">
          <MagnifyingGlassIcon
            aria-hidden="true"
            className="text-ink-muted size-4 shrink-0"
          />
          <input
            aria-label="Search filter options"
            className="text-ink placeholder:text-ink-muted h-11 min-w-0 flex-1 bg-transparent text-base outline-none sm:h-10 sm:text-sm"
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            placeholder="Quick-find brand, style, category…"
            type="search"
            value={query}
          />
          {query === "" ? null : (
            <button
              aria-label="Clear filter search"
              className="text-ink-muted hover:text-ink inline-flex size-10 items-center justify-center"
              onClick={() => {
                setQuery("");
              }}
              type="button"
            >
              <XIcon aria-hidden="true" className="size-3.5" />
            </button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-6">
          <div className="flex flex-col gap-7">
            <ChipGroup
              label="Category"
              name="category"
              options={flattenCategories(facets.categories)}
              query={query}
            />
            <ChipGroup
              label="Brands"
              name="brand"
              options={facets.brands}
              query={query}
            />
            <ChipGroup
              label="Style"
              name="style"
              options={facets.styles}
              query={query}
            />
            <ChipGroup label="Fit" name="fit" options={FITS} query={query} />
            <ChipGroup
              label="Condition"
              name="condition"
              options={CONDITIONS}
              query={query}
            />
            <ChipGroup label="Era" name="era" options={ERAS} query={query} />
            {query === "" ? (
              <SizeField
                onApplied={() => {
                  setOpen(false);
                }}
              />
            ) : null}
          </div>
        </div>

        <div className="safe-pb-4 border-hairline bg-surface-elevated flex items-center justify-between gap-4 border-t px-5 pt-4 sm:px-6">
          <Link
            className="eyebrow text-ink-muted hover:text-ink min-h-10 content-center transition-colors"
            onClick={() => {
              setOpen(false);
            }}
            search={{}}
            to={to}
          >
            Clear all
          </Link>
          <DrawerClose className="btn-primary btn-sm">View Pieces</DrawerClose>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
