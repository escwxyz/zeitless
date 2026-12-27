import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import {
  EditorialHero,
  ManifestoBand,
} from "@/components/shop/catalogue/editorial-hero";
import { getCatalogue } from "@/modules/ecommerce/catalogue/catalogue.function";
import { pageSeo } from "@/modules/system/site/seo";
import { siteStructuredData } from "@/modules/system/site/site-structured-data";

const route = getRouteApi("/_frontend/");
const layout = getRouteApi("/_frontend");

function LandingPage() {
  const { spotlight } = route.useLoaderData();
  const { piecesOnLine, nextDrop, readAt, site } = layout.useLoaderData();

  return (
    <main id="main">
      <EditorialHero
        nextDrop={nextDrop}
        piecesOnLine={piecesOnLine}
        readAt={readAt}
        siteName={site.name}
        spotlight={spotlight}
      />
      <ManifestoBand />
    </main>
  );
}

export const Route = createFileRoute("/_frontend/")({
  loader: async () => {
    const { pieces } = await getCatalogue({ data: {} });

    return { spotlight: pieces.find((piece) => piece.buyable) ?? pieces[0] };
  },
  // Checkout checks every Piece again, so a Piece shown Available a little too long is harmless
  staleTime: 30_000,
  component: LandingPage,
  head: ({ matches }) =>
    pageSeo(matches, { path: "/", structuredData: siteStructuredData }),
});
