import { ArrowLeftIcon } from "@phosphor-icons/react";
import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";

import { OffTheLine } from "@/components/shop/off-the-line";
import { ShopDate } from "@/components/shop/shop-date";
import { imageSrcSet, imageUrl } from "@/lib/image-url";
import { ArticleBody } from "@/modules/marketing/articles/article-body.component";
import { ArticleCard } from "@/modules/marketing/articles/article-card.component";
import { getArticle } from "@/modules/marketing/articles/articles.function";
import { articleSearch } from "@/modules/marketing/articles/articles.schema";
import { pageTitle } from "@/modules/system/site/page-title";

const route = getRouteApi("/_frontend/journal/$slug");

function ArticlePage() {
  const { article, content, more, preview, references } = route.useLoaderData();
  const { category, cover, excerpt, publishedAt, title } = article;

  return (
    <main className="flex flex-col gap-16 pb-12 md:gap-20" id="main">
      <article className="mx-auto flex w-full max-w-[1440px] flex-col gap-10 px-5 pt-4 sm:pt-6 md:gap-14 md:px-10 md:pt-8">
        <nav aria-label="Breadcrumb">
          <Link
            className="eyebrow text-ink-muted hover:text-ink inline-flex min-h-9 items-center gap-2 transition-colors"
            to="/journal"
          >
            <ArrowLeftIcon aria-hidden="true" className="size-3.5" />
            <span>Back to Journal</span>
          </Link>
        </nav>

        {preview ? (
          <p className="border-accent/30 bg-accent-soft text-ink border px-4 py-3 text-sm">
            Preview of the latest draft. Customers may see an older version, or
            none.
          </p>
        ) : null}

        <header className="mx-auto flex max-w-4xl flex-col items-center gap-5 text-center">
          <p className="meta-mono text-ink-muted flex flex-wrap justify-center gap-x-4 gap-y-1">
            {category === null ? null : (
              <Link
                className="link-editorial text-ink"
                search={{ category: category.slug }}
                to="/journal"
              >
                {category.name}
              </Link>
            )}
            {publishedAt === null ? null : <ShopDate iso={publishedAt} />}
          </p>
          <h1 className="font-editorial text-display text-ink">{title}</h1>
          <p className="text-ink-secondary max-w-[54ch] text-base text-pretty">
            {excerpt}
          </p>
        </header>

        {cover === null ? null : (
          <img
            alt={cover.alt}
            className="bg-surface-subtle mx-auto aspect-3/2 w-full max-w-6xl object-cover md:aspect-2/1"
            fetchPriority="high"
            sizes="(max-width: 1152px) 100vw, 1152px"
            src={imageUrl(cover.url, 1440)}
            srcSet={imageSrcSet(cover.url)}
          />
        )}

        <ArticleBody content={content} references={references} />
      </article>

      {more.length === 0 ? null : (
        <section
          aria-labelledby="more-heading"
          className="border-hairline mx-auto flex w-full max-w-[1440px] flex-col gap-8 border-t px-5 pt-14 md:px-10"
        >
          <p className="eyebrow text-ink-muted" id="more-heading">
            More from the Journal
          </p>
          <ul className="grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8">
            {more.map((other) => (
              <li key={other.id}>
                <ArticleCard article={other} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

export const Route = createFileRoute("/_frontend/journal/$slug")({
  validateSearch: articleSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps, params }) =>
    await getArticle({ data: { slug: params.slug, preview: deps.preview } }),
  // Pieces in it can sell; Checkout checks every Piece again, so a short delay is harmless
  staleTime: 30_000,
  component: ArticlePage,
  // Set here so a missing one keeps the header and footer
  notFoundComponent: OffTheLine,
  head: ({ loaderData, matches }) => {
    if (loaderData === undefined) {
      return { meta: [{ title: pageTitle(matches, "Journal") }] };
    }

    const { article, preview, shareImage, url } = loaderData;

    return {
      links: [{ rel: "canonical", href: url }],
      meta: [
        { title: pageTitle(matches, article.title) },
        { name: "description", content: article.excerpt },
        { property: "og:type", content: "article" },
        { property: "og:title", content: article.title },
        { property: "og:description", content: article.excerpt },
        { property: "og:url", content: url },
        ...(shareImage === null
          ? []
          : [
              { property: "og:image", content: shareImage },
              { name: "twitter:card", content: "summary_large_image" },
            ]),
        ...(article.publishedAt === null
          ? []
          : [
              {
                property: "article:published_time",
                content: article.publishedAt,
              },
            ]),
        ...(preview ? [{ name: "robots", content: "noindex" }] : []),
      ],
    };
  },
});
