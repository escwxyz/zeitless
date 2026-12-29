import { createFileRoute, getRouteApi, redirect } from "@tanstack/react-router";

import { CatalogueListing } from "@/components/shop/catalogue/catalogue-listing";
import { getCatalogue } from "@/modules/ecommerce/catalogue/catalogue.function";
import { shopSearch } from "@/modules/ecommerce/catalogue/shop.schema";
import { listingPath, pageSeo, siteNameFrom } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/shop");

function CataloguePage() {
  return (
    <CatalogueListing data={route.useLoaderData()} search={route.useSearch()} />
  );
}

export const Route = createFileRoute("/_frontend/shop")({
  validateSearch: shopSearch,
  beforeLoad: ({ search }) => {
    if (search.archive === true) {
      const { archive: _archive, view: _view, at: _at, ...filters } = search;

      throw redirect({ to: "/archive", search: filters });
    }
  },
  loaderDeps: ({ search: { view: _view, at: _at, ...filters } }) => filters,
  loader: async ({ deps }) => await getCatalogue({ data: deps }),
  // Checkout checks every Piece again, so a Piece shown Available a little too long is harmless
  staleTime: 30_000,
  component: CataloguePage,
  head: ({ match, matches }) =>
    pageSeo(matches, {
      title: "Catalogue",
      description: `Every Piece available from ${siteNameFrom(matches)} right now: one of one, measured flat and sold once.`,
      path: listingPath("/shop", match.loaderDeps),
    }),
});
