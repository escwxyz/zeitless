import { ArrowRightIcon, ArrowUpRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { ProtectedImage } from "@/components/shop/protected-image";
import { imageSrcSet, imageUrl } from "@/lib/image-url";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import type { ArticleSummary } from "@/modules/marketing/articles/articles.server";

export function HomeJournal({
  story,
}: {
  story: ArticleSummary & { pieces: PieceView[] };
}) {
  const { category, cover, title, slug, excerpt, pieces } = story;
  const [preview, setPreview] = useState<number | null>(null);
  const photo = preview === null ? undefined : pieces[preview]?.photos[0];

  return (
    <section
      aria-labelledby="story-title"
      className="home-spread my-20 grid items-center gap-8 md:my-32 md:grid-cols-[1.4fr_1fr] md:gap-12 lg:gap-24"
    >
      {cover === null ? null : (
        <Link
          aria-label={title}
          className="relative block md:sticky md:top-24 md:self-start"
          params={{ slug }}
          to="/journal/$slug"
        >
          <ProtectedImage
            alt={cover.alt}
            className="bg-surface-subtle aspect-piece w-full object-cover md:max-h-[76svh]"
            frameClassName="w-full"
            loading="lazy"
            sizes="(min-width: 768px) 55vw, 94vw"
            src={imageUrl(cover.url, 960)}
            srcSet={imageSrcSet(cover.url)}
          />
          {preview !== null && photo !== undefined ? (
            <span
              aria-hidden="true"
              className="bg-surface absolute right-6 bottom-6 hidden w-1/4 p-2 md:block"
            >
              <ProtectedImage
                alt=""
                className="aspect-piece w-full object-cover"
                frameClassName="w-full"
                src={imageUrl(photo.url, 320)}
              />
              <span className="meta-mono mt-2 block">0{preview + 1}</span>
            </span>
          ) : null}
        </Link>
      )}
      <div className="min-w-0 only:col-span-full only:mx-auto only:max-w-xl">
        <p className="eyebrow mb-5">
          {category?.slug === "worn-now" ? "Worn now" : "From the Journal"}
        </p>
        <h2
          className="font-editorial text-headline text-balance"
          id="story-title"
        >
          {title}
        </h2>
        <p className="text-ink-secondary mt-5 max-w-md text-base text-pretty">
          {excerpt}
        </p>
        {pieces.length > 0 ? (
          <ol className="border-hairline mt-8 border-y">
            {pieces.map((piece, index) => (
              <li className="border-hairline not-last:border-b" key={piece.id}>
                <Link
                  className="group flex min-h-16 items-center gap-4 py-4"
                  onBlur={() => {
                    setPreview(null);
                  }}
                  onFocus={() => {
                    setPreview(index);
                  }}
                  onPointerEnter={() => {
                    setPreview(index);
                  }}
                  onPointerLeave={() => {
                    setPreview(null);
                  }}
                  params={{ slug: piece.slug }}
                  to="/pieces/$slug"
                >
                  <span className="meta-mono text-ink-muted">0{index + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium underline-offset-4 group-hover:underline">
                      {piece.title}
                    </span>
                    <span className="text-ink-secondary mt-1 block text-sm">
                      {piece.sizeLabel} · {piece.condition}
                      {piece.price !== null && !piece.buyable
                        ? ` · ${piece.stateLabel}`
                        : null}
                    </span>
                  </span>
                  <PiecePrice className="flex-wrap justify-end" piece={piece} />
                  <ArrowUpRightIcon
                    aria-hidden="true"
                    className="size-4 shrink-0"
                  />
                </Link>
              </li>
            ))}
          </ol>
        ) : null}
        <Link className="edit-link mt-6" params={{ slug }} to="/journal/$slug">
          Read the story <ArrowRightIcon aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
