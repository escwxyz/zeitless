import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";

import type { Facets } from "@/modules/ecommerce/catalogue/catalogue.function";
import { pageSeo, siteNameFrom } from "@/modules/system/site/seo";
import { breadcrumbs } from "@/modules/system/site/structured-data";

const layout = getRouteApi("/_frontend");

const alphabet = new Intl.Collator("en", {
  sensitivity: "base",
  numeric: true,
});

const leadingLetter = /^\p{L}/u;

function groupBrands(brands: Facets["brands"]) {
  const groups = new Map<string, Facets["brands"]>();

  for (const brand of brands.toSorted((a, b) =>
    alphabet.compare(a.label, b.label)
  )) {
    const initial =
      leadingLetter
        .exec(brand.label.trim().normalize("NFKD"))?.[0]
        .toUpperCase() ?? "#";

    const group = groups.get(initial);

    if (group) {
      group.push(brand);
    } else {
      groups.set(initial, [brand]);
    }
  }

  return [...groups];
}

function BrandsPage() {
  const { facets } = layout.useLoaderData();
  const groups = groupBrands(facets.brands);

  return (
    <main
      className="mx-auto max-w-[1440px] px-5 pt-12 pb-16 md:px-10 md:pt-16"
      id="main"
    >
      <header className="flex flex-col gap-6 pb-8">
        <h1 className="font-editorial text-display text-ink">Brands</h1>
        {groups.length > 1 ? (
          <nav aria-label="Jump to initial" className="flex flex-wrap">
            {groups.map(([initial]) => (
              <a
                className="text-ink-secondary hover:text-ink inline-flex size-11 items-center justify-center font-medium underline-offset-4 hover:underline"
                href={`#brands-${initial === "#" ? "other" : initial}`}
                key={initial}
              >
                {initial}
              </a>
            ))}
          </nav>
        ) : null}
      </header>

      {groups.length === 0 ? (
        <p className="text-ink-secondary">
          No Brands here yet. Please check back soon.
        </p>
      ) : null}
      {groups.map(([initial, brands]) => (
        <section
          className="border-hairline grid scroll-mt-24 grid-cols-[3rem_1fr] gap-4 border-t py-6 md:grid-cols-[1fr_5fr] md:py-8"
          id={`brands-${initial === "#" ? "other" : initial}`}
          key={initial}
        >
          <h2 className="font-editorial text-headline text-ink">{initial}</h2>
          <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {brands.map(({ label, value }) => (
              <li key={value}>
                <Link
                  className="text-ink flex min-h-11 items-center text-lg wrap-anywhere underline-offset-4 hover:underline"
                  params={{ slug: value }}
                  to="/brands/$slug"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

export const Route = createFileRoute("/_frontend/brands/")({
  component: BrandsPage,
  head: ({ matches }) =>
    pageSeo(matches, {
      title: "Brands",
      description: `Browse all Brands at ${siteNameFrom(matches)} from A to Z and explore their available and archived Pieces.`,
      path: "/brands",
      structuredData: (site) => [
        breadcrumbs(site, [{ name: "Brands", path: "/brands" }]),
      ],
    }),
});
