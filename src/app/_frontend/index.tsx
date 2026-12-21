import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";

import { Pagination } from "@/components/shop/pagination";
import {
  catalogueFilters,
  getCatalogue,
} from "@/modules/ecommerce/catalogue/catalogue.function";
import type { CatalogueFilters } from "@/modules/ecommerce/catalogue/catalogue.function";
import { parseSizeForm } from "@/modules/ecommerce/catalogue/catalogue.schema";
import { PieceCard } from "@/modules/ecommerce/catalogue/piece-card.component";
import { CurrencySwitcher } from "@/modules/ecommerce/pricing/currency-switcher.component";

const route = getRouteApi("/_frontend/");

const CONDITIONS = [
  { value: "deadstock", label: "Deadstock" },
  { value: "like-new", label: "Like new" },
  { value: "good", label: "Good" },
  { value: "worn", label: "Worn" },
] as const;

const FITS = [
  { value: "menswear", label: "Menswear" },
  { value: "womenswear", label: "Womenswear" },
  { value: "unisex", label: "Unisex" },
] as const;

const ERAS = ["Pre-1970s", "1970s", "1980s", "1990s", "Y2K", "2010s", "2020s"];

function FilterGroup({
  name,
  label,
  options,
}: {
  name: Exclude<keyof CatalogueFilters, "page" | "archive">;
  label: string;
  options: readonly { value: string; label: string }[];
}) {
  const search = route.useSearch();
  const current = search[name];

  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-xs font-medium uppercase">{label}</legend>
      {options.map((option) => (
        <Link
          className={current === option.value ? "font-medium underline" : ""}
          key={option.value}
          search={(previous) => ({
            ...previous,
            page: undefined,
            [name]: current === option.value ? undefined : option.value,
          })}
          to="/"
        >
          {option.label}
        </Link>
      ))}
    </fieldset>
  );
}

function SizeFilter() {
  const search = route.useSearch();
  const navigate = route.useNavigate();

  function onSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = parseSizeForm(new FormData(event.currentTarget));

    if (form.success) {
      void navigate({
        search: (previous) => ({
          ...previous,
          page: undefined,
          size: form.data.size,
        }),
      });
    }
  }

  return (
    <form className="flex flex-col gap-1" onSubmit={onSubmit}>
      <label className="text-xs font-medium uppercase" htmlFor="size">
        Size Label
      </label>
      <input
        className="rounded border px-2 py-1"
        defaultValue={search.size}
        id="size"
        key={search.size}
        name="size"
        placeholder="M, 32/32, EU 43"
      />
    </form>
  );
}

function BrowsePage() {
  const { pieces, facets, currency, currencies, pagination } =
    route.useLoaderData();

  const search = route.useSearch();

  return (
    <main className="mx-auto grid max-w-7xl gap-8 px-4 py-8 md:grid-cols-[200px_1fr]">
      <aside className="flex flex-col gap-6 text-sm">
        <CurrencySwitcher currencies={currencies} currency={currency} />
        <FilterGroup label="Brand" name="brand" options={facets.brands} />
        <FilterGroup
          label="Category"
          name="category"
          options={facets.categories}
        />
        <FilterGroup label="Style" name="style" options={facets.styles} />
        <FilterGroup
          label="Era"
          name="era"
          options={ERAS.map((era) => ({ value: era, label: era }))}
        />
        <SizeFilter />
        <FilterGroup label="Condition" name="condition" options={CONDITIONS} />
        <FilterGroup label="Fit" name="fit" options={FITS} />
        <Link search={{ archive: search.archive }} to="/">
          Clear filters
        </Link>
      </aside>
      <section className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">
          {search.archive === true ? "Archive" : "Available now"}
        </h1>
        {pieces.length === 0 && pagination.page === 1 ? (
          <p>Nothing matches these filters.</p>
        ) : null}
        {pieces.length > 0 ? (
          <ul className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            {pieces.map((piece) => (
              <li key={piece.id}>
                <PieceCard piece={piece} />
              </li>
            ))}
          </ul>
        ) : null}
        <Pagination {...pagination} />
      </section>
    </main>
  );
}

export const Route = createFileRoute("/_frontend/")({
  validateSearch: catalogueFilters,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => await getCatalogue({ data: deps }),
  component: BrowsePage,
  head: () => ({ meta: [{ title: "Zeitless" }] }),
});
