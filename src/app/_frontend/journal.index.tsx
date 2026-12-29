import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";

import { Pagination } from "@/components/shop/pagination";
import { flattenCategories } from "@/modules/ecommerce/catalogue/category-tree";
import { ArticleCard } from "@/modules/marketing/articles/article-card.component";
import { journalStructuredData } from "@/modules/marketing/articles/article-structured-data";
import { getJournal } from "@/modules/marketing/articles/articles.function";
import { journalSearch } from "@/modules/marketing/articles/articles.schema";
import {
  isFiltered,
  listingPath,
  pageSeo,
  siteNameFrom,
} from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/journal/");

const categoryLinkClass =
  "eyebrow border-hairline-strong text-ink-secondary hover:text-ink data-[status=active]:border-ink data-[status=active]:bg-ink data-[status=active]:text-surface-elevated inline-flex min-h-10 items-center border px-3.5 transition-colors";

function JournalPage() {
  const { articles, categories, pagination } = route.useLoaderData();

  return (
    <main
      className="mx-auto flex max-w-[1440px] flex-col gap-10 px-5 pt-12 pb-16 md:px-10 md:pt-16"
      id="main"
    >
      <header className="border-hairline flex flex-col gap-3 border-b pb-10">
        <p className="eyebrow text-ink-muted">Notes from the Shop</p>
        <h1 className="font-editorial text-display text-ink">
          The <em className="font-normal italic">Journal</em>
        </h1>
        <p className="text-ink-secondary max-w-[54ch] text-base text-pretty">
          How we source, measure and care for Pieces, and the stories behind the
          ones in the catalogue.
        </p>
      </header>

      {categories.length === 0 ? null : (
        <nav aria-label="Journal categories" className="flex flex-wrap gap-2">
          <Link
            activeOptions={{ exact: true }}
            className={categoryLinkClass}
            search={{}}
            to="/journal"
          >
            All
          </Link>
          {flattenCategories(categories).map(({ label, value }) => (
            <Link
              activeOptions={{ exact: false }}
              className={categoryLinkClass}
              key={value}
              search={{ category: value }}
              to="/journal"
            >
              {label}
            </Link>
          ))}
        </nav>
      )}

      {pagination.total === 0 ? (
        <p className="text-ink-secondary text-base">
          No Articles here yet. Please check back soon.
        </p>
      ) : (
        <ul className="grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8">
          {articles.map((article, index) => (
            <li key={article.id}>
              <ArticleCard article={article} priority={index === 0} />
            </li>
          ))}
        </ul>
      )}

      <Pagination {...pagination} unit="Article" />
    </main>
  );
}

export const Route = createFileRoute("/_frontend/journal/")({
  validateSearch: journalSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => await getJournal({ data: deps }),
  staleTime: 5 * 60_000,
  component: JournalPage,
  head: ({ loaderData, match, matches }) => {
    const path = listingPath("/journal", match.loaderDeps);

    return pageSeo(matches, {
      title: "Journal",
      description: `How ${siteNameFrom(matches)} sources, measures and cares for secondhand Pieces, and the stories behind them.`,
      path,
      // A category counts as the whole Journal, which lists other Articles
      structuredData:
        loaderData === undefined || isFiltered(match.loaderDeps)
          ? undefined
          : (site) =>
              journalStructuredData(
                { articles: loaderData.articles, path },
                site
              ),
    });
  },
});
