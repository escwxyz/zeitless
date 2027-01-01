import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { OffTheLine } from "@/components/shop/off-the-line";
import { ShopDate } from "@/components/shop/shop-date";
import { LegalBody } from "@/modules/system/site/legal-body.component";
import { pageSeo } from "@/modules/system/site/seo";
import { getLegalPage } from "@/modules/system/site/site.function";

const route = getRouteApi("/_frontend/legal/$page");

function LegalPage() {
  const { content, title, updatedAt } = route.useLoaderData();

  return (
    <main
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-10 px-5 pt-12 pb-16 md:gap-14 md:px-10 md:pt-16"
      id="main"
    >
      <header className="mx-auto flex w-full max-w-[42rem] flex-col gap-3">
        <h1 className="font-editorial text-display text-ink">{title}</h1>
        <p className="meta-mono text-ink-muted">
          Last updated <ShopDate iso={updatedAt} />
        </p>
      </header>
      <LegalBody content={content} />
    </main>
  );
}

export const Route = createFileRoute("/_frontend/legal/$page")({
  loader: async ({ params }) =>
    await getLegalPage({ data: { slug: params.page } }),
  staleTime: 5 * 60_000,
  component: LegalPage,
  // Set here so a missing one keeps the header and footer
  notFoundComponent: OffTheLine,
  head: ({ loaderData, matches, params }) =>
    pageSeo(
      matches,
      loaderData === undefined
        ? { title: "Legal", noIndex: true }
        : { title: loaderData.title, path: `/legal/${params.page}` }
    ),
});
