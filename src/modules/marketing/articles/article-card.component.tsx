import { Link } from "@tanstack/react-router";

import { ProtectedImage } from "@/components/shop/protected-image";
import { ShopDate } from "@/components/shop/shop-date";
import { imageSrcSet, imageUrl } from "@/lib/image-url";

import type { ArticleSummary } from "./articles.server";

export function ArticleCard({
  article,
  priority = false,
}: {
  article: ArticleSummary;
  priority?: boolean;
}) {
  const { category, cover, excerpt, publishedAt, slug, title } = article;

  return (
    <article className="group relative flex h-full flex-col gap-4">
      <div className="bg-surface-subtle border-hairline/70 aspect-3/2 overflow-hidden border">
        {cover === null ? null : (
          <ProtectedImage
            alt={cover.alt}
            className="piece-card-media fine:group-hover:scale-102 size-full object-cover"
            fetchPriority={priority ? "high" : undefined}
            loading={priority ? undefined : "lazy"}
            sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
            src={imageUrl(cover.url, 640)}
            srcSet={imageSrcSet(cover.url)}
          />
        )}
      </div>
      <div className="flex flex-col gap-2">
        <p className="meta-mono text-ink-muted flex flex-wrap gap-x-3">
          {category === null ? null : <span>{category.name}</span>}
          {publishedAt === null ? null : <ShopDate iso={publishedAt} />}
        </p>
        <h2 className="font-editorial text-title text-ink">
          {/* The whole card is the link's target; its name is only the title */}
          <Link
            className="group-hover:text-ink-secondary transition-colors after:absolute after:inset-0"
            params={{ slug }}
            to="/journal/$slug"
          >
            {title}
          </Link>
        </h2>
        <p className="text-ink-secondary line-clamp-3 text-sm text-pretty">
          {excerpt}
        </p>
      </div>
    </article>
  );
}
