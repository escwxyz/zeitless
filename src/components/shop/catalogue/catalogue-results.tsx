import { CheckIcon, PlusIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { ProtectedImage } from "@/components/shop/protected-image";
import { useAddToCart } from "@/hooks/use-add-to-cart";
import { imageUrl } from "@/lib/image-url";
import { cn } from "@/lib/utils";
import { PieceCard } from "@/modules/ecommerce/catalogue/piece-card.component";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

import type { CatalogueView } from "./catalogue-toolbar";

function IndexTable({
  pieces,
  offset,
}: {
  pieces: readonly PieceView[];
  offset: number;
}) {
  const { addToCart, has } = useAddToCart();

  return (
    <>
      <ul className="border-hairline flex flex-col border-t md:hidden">
        {pieces.map((piece, index) => {
          const [photo] = piece.photos;
          const inCart = has(piece.id);

          return (
            <li
              className="border-hairline flex items-center gap-3.5 border-b py-3.5"
              key={`mobile-${piece.id}`}
            >
              <Link
                className="aspect-piece bg-surface-subtle w-14 shrink-0 overflow-hidden"
                params={{ slug: piece.slug }}
                to="/pieces/$slug"
                viewTransition
              >
                {photo === undefined ? null : (
                  <ProtectedImage
                    alt={photo.alt}
                    className="size-full object-cover"
                    loading="lazy"
                    src={imageUrl(photo.url, 320)}
                  />
                )}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="eyebrow text-ink-muted truncate">
                  {String(offset + index + 1).padStart(3, "0")} ·{" "}
                  {piece.brands.join(" × ")}
                </span>
                <Link
                  className="text-ink truncate text-sm font-medium"
                  params={{ slug: piece.slug }}
                  to="/pieces/$slug"
                  viewTransition
                >
                  {piece.title}
                </Link>
                <span className="meta-mono text-ink-muted text-xs">
                  {piece.sizeLabel} · {piece.condition}
                </span>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <PiecePrice className="text-sm" piece={piece} />
                {piece.buyable ? (
                  <button
                    aria-label={
                      inCart
                        ? `${piece.title} is in your Cart`
                        : `Add ${piece.title} to your Cart`
                    }
                    className={cn(
                      "relative inline-flex size-9 min-h-9 items-center justify-center border transition-colors before:absolute before:-inset-1.5",
                      inCart
                        ? "border-ink bg-ink text-surface-elevated"
                        : "border-hairline-strong text-ink"
                    )}
                    disabled={inCart}
                    onClick={(event) => {
                      addToCart(piece.id, photo?.url, event.currentTarget);
                    }}
                    type="button"
                  >
                    {inCart ? (
                      <CheckIcon
                        aria-hidden="true"
                        className="size-4"
                        weight="bold"
                      />
                    ) : (
                      <PlusIcon
                        aria-hidden="true"
                        className="size-4"
                        weight="bold"
                      />
                    )}
                  </button>
                ) : (
                  <span className="eyebrow text-accent">
                    {piece.reserved ? "Held" : piece.stateLabel}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">
            Available archive Pieces in tabular index view
          </caption>
          <thead>
            <tr className="eyebrow border-hairline text-ink-muted border-b">
              <th className="py-3 pr-4 font-medium" scope="col">
                No.
              </th>
              <th className="py-3 pr-4 font-medium max-md:hidden" scope="col">
                Brand
              </th>
              <th className="py-3 pr-4 font-medium" scope="col">
                Piece
              </th>
              <th className="py-3 pr-4 font-medium max-lg:hidden" scope="col">
                Category
              </th>
              <th className="py-3 pr-4 font-medium max-sm:hidden" scope="col">
                Size
              </th>
              <th className="py-3 pr-4 font-medium max-md:hidden" scope="col">
                Condition
              </th>
              <th className="py-3 pr-4 text-right font-medium" scope="col">
                Price
              </th>
              <th className="py-3 text-right font-medium" scope="col">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {pieces.map((piece, index) => {
              const [photo] = piece.photos;
              const inCart = has(piece.id);

              return (
                <tr
                  className="border-hairline hover:bg-surface-subtle/70 border-b transition-colors"
                  key={piece.id}
                >
                  <td className="meta-mono text-ink-muted py-3.5 pr-4">
                    {String(offset + index + 1).padStart(3, "0")}
                  </td>
                  <td className="text-ink-secondary py-3.5 pr-4 text-sm max-md:hidden">
                    {piece.brands.join(" × ")}
                  </td>
                  <td className="py-3.5 pr-4">
                    <Link
                      className="group inline-flex items-center gap-3 font-medium"
                      params={{ slug: piece.slug }}
                      to="/pieces/$slug"
                      viewTransition
                    >
                      {photo === undefined ? null : (
                        <ProtectedImage
                          alt=""
                          className="size-full object-cover"
                          frameClassName="aspect-piece bg-surface-subtle w-9 shrink-0"
                          loading="lazy"
                          src={imageUrl(photo.url, 320)}
                        />
                      )}
                      <span className="text-ink group-hover:text-ink-secondary transition-colors">
                        {piece.title}
                      </span>
                    </Link>
                  </td>
                  <td className="text-ink-secondary py-3.5 pr-4 text-sm max-lg:hidden">
                    {piece.category}
                  </td>
                  <td className="meta-mono text-ink-secondary py-3.5 pr-4 max-sm:hidden">
                    {piece.sizeLabel}
                  </td>
                  <td className="text-ink-secondary py-3.5 pr-4 text-sm max-md:hidden">
                    {piece.condition}
                  </td>
                  <td className="py-3.5 pr-4 text-right">
                    <PiecePrice className="text-sm" piece={piece} />
                  </td>
                  <td className="py-3.5 text-right">
                    {piece.buyable ? (
                      <button
                        className={cn(
                          "eyebrow inline-flex min-h-9 items-center border px-3 transition-colors",
                          inCart
                            ? "border-ink bg-ink text-surface-elevated"
                            : "border-hairline-strong text-ink hover:border-ink hover:bg-ink hover:text-surface-elevated"
                        )}
                        disabled={inCart}
                        onClick={(event) => {
                          addToCart(piece.id, photo?.url, event.currentTarget);
                        }}
                        type="button"
                      >
                        {inCart ? "In Cart" : "Add"}
                      </button>
                    ) : (
                      <span className="eyebrow text-accent">
                        {piece.reserved ? "Held" : piece.stateLabel}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function CatalogueResults({
  pieces,
  view,
  offset,
}: {
  pieces: readonly PieceView[];
  view: CatalogueView;
  offset: number;
}) {
  if (pieces.length === 0) {
    return (
      <div className="border-hairline flex flex-col items-start gap-5 border-b py-16">
        <h3 className="font-editorial text-title text-ink">
          No Pieces match these filters.
        </h3>
        <p className="text-ink-secondary max-w-md text-sm">
          Every Piece is one of one and stock shifts quickly. Clear your filters
          or browse Sold Pieces in the Archive.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link className="btn-primary btn-sm" search={{}} to="/shop">
            Clear Filters
          </Link>
          <Link className="btn-secondary btn-sm" to="/archive">
            Browse Archive
          </Link>
        </div>
      </div>
    );
  }

  if (view === "index") {
    return <IndexTable offset={offset} pieces={pieces} />;
  }

  return (
    <ul
      className={cn(
        "grid",
        view === "editorial"
          ? "grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2 md:gap-x-12 md:gap-y-20"
          : "grid-cols-2 gap-x-3.5 gap-y-8 sm:gap-x-6 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-14"
      )}
    >
      {pieces.map((piece, index) => (
        <li className={index >= 4 ? "scroll-reveal" : undefined} key={piece.id}>
          <PieceCard
            editorial={view === "editorial"}
            number={offset + index + 1}
            piece={piece}
            priority={index < 2}
          />
        </li>
      ))}
    </ul>
  );
}
