import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { CloserLook } from "@/components/shop/catalogue/closer-look";
import { EditorialHero } from "@/components/shop/catalogue/editorial-hero";
import { HomeJournal } from "@/components/shop/catalogue/home-journal";
import { NextDrop } from "@/components/shop/catalogue/next-drop";
import { SelectedPieces } from "@/components/shop/catalogue/selected-pieces";
import { getHome } from "@/modules/ecommerce/catalogue/catalogue.function";
import { pageSeo } from "@/modules/system/site/seo";
import { siteStructuredData } from "@/modules/system/site/site-structured-data";

const route = getRouteApi("/_frontend/");
const layout = getRouteApi("/_frontend");

function LandingPage() {
  const { pieces, story } = route.useLoaderData();
  const { nextDrop, readAt } = layout.useLoaderData();
  const [spotlight, ...selected] = pieces;
  const study = pieces.find((piece) => piece.measurements.length > 0);

  return (
    <main id="main">
      <EditorialHero nextDrop={nextDrop} spotlight={spotlight} />
      <SelectedPieces pieces={selected} />
      {study ? <CloserLook piece={study} /> : null}
      {story ? <HomeJournal key={story.id} story={story} /> : null}
      {nextDrop ? <NextDrop drop={nextDrop} readAt={readAt} /> : null}
    </main>
  );
}

export const Route = createFileRoute("/_frontend/")({
  loader: async () => await getHome(),
  staleTime: 30_000,
  component: LandingPage,
  head: ({ matches }) =>
    pageSeo(matches, { path: "/", structuredData: siteStructuredData }),
});
