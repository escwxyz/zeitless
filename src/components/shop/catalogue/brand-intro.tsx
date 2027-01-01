import { ArrowLeftIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { ProtectedImage } from "@/components/shop/protected-image";
import { imageUrl } from "@/lib/image-url";
import type { getBrand } from "@/modules/ecommerce/catalogue/catalogue.function";

export function BrandIntro({
  brand,
}: {
  brand: Awaited<ReturnType<typeof getBrand>>;
}) {
  const description = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);

  useEffect(() => {
    const paragraph = description.current;

    const observer = new ResizeObserver(([entry]) => {
      const text = entry.target;
      setClipped(text.scrollHeight > text.clientHeight);
    });

    if (paragraph && !expanded) {
      observer.observe(paragraph);
    }

    return () => {
      observer.disconnect();
    };
  }, [expanded]);

  return (
    <header className="flex min-w-0 flex-col items-start gap-4">
      <Link
        className="eyebrow text-ink-muted hover:text-ink inline-flex min-h-9 items-center gap-2"
        to="/brands"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-3.5" />
        All Brands
      </Link>
      <div className="flex max-w-full items-center gap-8">
        {brand.image ? (
          <ProtectedImage
            alt={brand.image.alt}
            className="size-full object-contain"
            frameClassName="hidden size-32 shrink-0 md:block"
            src={imageUrl(brand.image.url, 320)}
          />
        ) : null}
        <div className="min-w-0">
          <h1
            className="font-editorial text-headline text-ink wrap-anywhere"
            id="catalogue-heading"
          >
            {brand.name}
          </h1>
          <p
            ref={description}
            className="text-ink-secondary mt-3 max-w-[65ch] leading-relaxed whitespace-pre-line data-[collapsed=true]:line-clamp-3"
            data-collapsed={!expanded}
            id="brand-description"
          >
            {brand.description}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 text-sm">
            {clipped ? (
              <button
                aria-controls="brand-description"
                aria-expanded={expanded}
                className="min-h-10 underline underline-offset-4"
                onClick={() => {
                  setExpanded(!expanded);
                }}
                type="button"
              >
                {expanded ? "Show less" : "Read more"}
              </button>
            ) : null}
            <Link
              className="inline-flex min-h-10 items-center underline underline-offset-4"
              search={{ brand: brand.slug }}
              to="/archive"
            >
              View {brand.name} in the Archive
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
