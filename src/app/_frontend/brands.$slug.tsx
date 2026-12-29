import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { CatalogueListing } from "@/components/shop/catalogue/catalogue-listing";
import { OffTheLine } from "@/components/shop/off-the-line";
import {
  getBrand,
  getCatalogue,
} from "@/modules/ecommerce/catalogue/catalogue.function";
import { brandStructuredData } from "@/modules/ecommerce/catalogue/listing-structured-data";
import { shopSearch } from "@/modules/ecommerce/catalogue/shop.schema";
import { isFiltered, listingPath, pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/brands/$slug");

function BrandPage() {
  const { brand, catalogue } = route.useLoaderData();

  return (
    <CatalogueListing
      brand={brand}
      data={catalogue}
      search={route.useSearch()}
    />
  );
}

export const Route = createFileRoute("/_frontend/brands/$slug")({
  validateSearch: shopSearch,
  loaderDeps: ({
    search: {
      view: _view,
      at: _at,
      archive: _archive,
      brand: _brand,
      ...filters
    },
  }) => filters,
  loader: async ({ deps, params }) => {
    const [brand, catalogue] = await Promise.all([
      getBrand({ data: { slug: params.slug } }),
      getCatalogue({ data: { ...deps, brand: params.slug } }),
    ]);

    return { brand, catalogue };
  },
  staleTime: 30_000,
  component: BrandPage,
  notFoundComponent: OffTheLine,
  head: ({ loaderData, matches, match }) => {
    if (!loaderData) {
      return pageSeo(matches, { title: "Brands", noIndex: true });
    }

    const { brand, catalogue } = loaderData;
    const path = listingPath(`/brands/${brand.slug}`, match.loaderDeps);

    return pageSeo(matches, {
      meta: brand.meta,
      title: brand.name,
      description: brand.description,
      path,
      image: brand.image ?? undefined,
      // A filtered page counts as the unfiltered one, which lists other Pieces
      structuredData: isFiltered(match.loaderDeps)
        ? undefined
        : (site) =>
            brandStructuredData(
              { ...brand, path, pieces: catalogue.pieces },
              site
            ),
    });
  },
});
