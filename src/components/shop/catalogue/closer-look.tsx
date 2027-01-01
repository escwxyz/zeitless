import { ArrowUpRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { Hourglass } from "@/components/shop/hourglass";
import { ProtectedImage } from "@/components/shop/protected-image";
import { imageSrcSet, imageUrl } from "@/lib/image-url";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

function StudyPhotos({ piece }: { piece: PieceView }) {
  const [cover, detail, flat] = piece.photos;

  return (
    <div className="aspect-piece bg-surface-subtle relative overflow-hidden">
      <ProtectedImage
        alt={(flat ?? cover).alt}
        className="size-full object-cover"
        loading="lazy"
        sizes="(min-width: 768px) 28rem, 90vw"
        src={imageUrl((flat ?? cover).url, 960)}
        srcSet={imageSrcSet((flat ?? cover).url)}
      />
      {detail === undefined ? null : (
        <ProtectedImage
          alt=""
          className="size-full object-cover"
          frameClassName="study-detail absolute inset-0"
          loading="lazy"
          src={imageUrl(detail.url, 640)}
        />
      )}
      {flat === undefined ? null : (
        <ProtectedImage
          alt=""
          className="size-full object-cover"
          frameClassName="study-cover absolute inset-0"
          loading="lazy"
          sizes="(min-width: 768px) 28rem, 90vw"
          src={imageUrl(cover.url, 960)}
          srcSet={imageSrcSet(cover.url)}
        />
      )}
    </div>
  );
}

export function CloserLook({ piece }: { piece: PieceView }) {
  return (
    <section
      aria-labelledby="study-title"
      className="piece-study bg-surface-subtle mt-20 py-14 md:mt-32 md:py-24"
    >
      <div className="mx-auto grid max-w-5xl items-center gap-8 px-6 md:grid-cols-2 md:gap-16 md:px-12 lg:gap-24">
        <StudyPhotos piece={piece} />
        <div className="mx-auto w-full max-w-sm text-center">
          <h2 className="font-editorial text-headline mb-3" id="study-title">
            A closer <em>look.</em>
          </h2>
          <p className="text-ink-secondary mx-auto max-w-[34ch] text-base text-pretty">
            We measure each piece flat. Compare these numbers with a favourite
            of your own.
          </p>
          <div aria-hidden="true" className="mt-7 mb-4">
            <Hourglass className="mx-auto h-8" />
            <div className="study-thread bg-ink mx-auto w-px" />
            <div className="study-ruler" />
          </div>
          <h3 className="mb-3 text-left text-lg font-medium">{piece.title}</h3>
          <dl className="text-left">
            {piece.measurements.slice(0, 4).map(({ name, cm }) => (
              <div
                className="border-hairline flex items-baseline justify-between gap-4 border-b py-2"
                key={name}
              >
                <dt>{name}</dt>
                <dd className="meta-mono text-sm">{cm} cm</dd>
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-4 py-2">
              <dt>Condition</dt>
              <dd>{piece.condition}</dd>
            </div>
          </dl>
          {piece.conditionNote === null ? null : (
            <p className="text-ink-secondary text-left text-sm">
              {piece.conditionNote}
            </p>
          )}
          <Link
            className="edit-link mt-4"
            params={{ slug: piece.slug }}
            to="/pieces/$slug"
          >
            View details <ArrowUpRightIcon aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
