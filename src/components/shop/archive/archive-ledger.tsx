import { Link } from "@tanstack/react-router";

import { ProtectedImage } from "@/components/shop/protected-image";
import { imageUrl } from "@/lib/image-url";
import { PieceCard } from "@/modules/ecommerce/catalogue/piece-card.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

function ArchiveRow({
  piece,
  number,
  onHover,
}: {
  piece: PieceView;
  number: number;
  onHover: (piece: PieceView | null) => void;
}) {
  const when = [piece.season, piece.era]
    .filter((part) => part !== null)
    .join(" · ");

  const [photo] = piece.photos;

  return (
    <tr
      className="group border-hairline hover:bg-surface-subtle/75 relative border-b transition-colors"
      onPointerEnter={() => {
        onHover(piece);
      }}
      onPointerLeave={() => {
        onHover(null);
      }}
    >
      <td className="meta-mono text-ink-muted py-3.5 pr-4">
        {String(number).padStart(3, "0")}
      </td>
      <td className="text-ink-secondary py-3.5 pr-4 text-sm max-md:hidden">
        {piece.brands.join(" × ")}
      </td>
      <td className="py-3.5 pr-4">
        <Link
          className="text-ink group-hover:text-ink-secondary flex items-center gap-3 font-medium transition-colors after:absolute after:inset-0"
          params={{ slug: piece.slug }}
          to="/pieces/$slug"
          viewTransition
        >
          {photo === undefined ? null : (
            <ProtectedImage
              alt=""
              className="size-full object-cover grayscale"
              frameClassName="aspect-piece bg-surface-subtle fine:hidden w-9 shrink-0"
              loading="lazy"
              src={imageUrl(photo.url, 320)}
            />
          )}
          <span>{piece.title}</span>
        </Link>
      </td>
      <td className="text-ink-secondary py-3.5 pr-4 text-sm max-lg:hidden">
        {piece.category}
      </td>
      <td className="meta-mono text-ink-muted py-3.5 pr-4 max-lg:hidden">
        {when || "—"}
      </td>
      <td className="meta-mono text-ink-secondary py-3.5 pr-4 max-sm:hidden">
        {piece.sizeLabel}
      </td>
      <td className="py-3.5 text-right">
        <span
          className={
            piece.state === "sold"
              ? "eyebrow text-ink"
              : "eyebrow text-ink-muted"
          }
        >
          {piece.stateLabel}
        </span>
      </td>
    </tr>
  );
}

export function ArchiveLedger({
  siteName,
  pieces,
  view,
  first,
  onHover,
}: {
  siteName: string;
  pieces: readonly PieceView[];
  view: "index" | "gallery";
  first: number;
  onHover: (piece: PieceView | null) => void;
}) {
  if (pieces.length === 0) {
    return (
      <div className="flex flex-col items-start gap-5 py-12">
        <p className="font-editorial text-title text-ink">
          No archived Pieces match these filters.
        </p>
        <Link className="btn-secondary btn-sm" search={{}} to="/archive">
          Clear Filters
        </Link>
      </div>
    );
  }

  if (view === "gallery") {
    return (
      <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-14">
        {pieces.map((piece, index) => (
          <li key={piece.id}>
            <PieceCard number={first + index} piece={piece} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <ul className="border-hairline flex flex-col border-t md:hidden">
        {pieces.map((piece, index) => {
          const [photo] = piece.photos;

          const when = [piece.season, piece.era]
            .filter((part) => part !== null)
            .join(" · ");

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
                    alt=""
                    className="size-full object-cover opacity-85 grayscale"
                    loading="lazy"
                    src={imageUrl(photo.url, 320)}
                  />
                )}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="eyebrow text-ink-muted truncate">
                  {String(first + index).padStart(3, "0")} ·{" "}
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
                  {piece.sizeLabel}
                  {when === "" ? "" : ` · ${when}`}
                </span>
              </div>
              <span
                className={
                  piece.state === "sold"
                    ? "eyebrow text-ink shrink-0"
                    : "eyebrow text-ink-muted shrink-0"
                }
              >
                {piece.stateLabel}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">
            Sold and Retired Pieces in the {siteName} Archive
          </caption>
          <thead>
            <tr className="eyebrow border-hairline text-ink-muted border-b">
              <th className="py-3 pr-4 font-medium" scope="col">
                No.
              </th>
              <th className="py-3 pr-4 font-medium" scope="col">
                Brand
              </th>
              <th className="py-3 pr-4 font-medium" scope="col">
                Piece
              </th>
              <th className="py-3 pr-4 font-medium max-lg:hidden" scope="col">
                Category
              </th>
              <th className="py-3 pr-4 font-medium max-lg:hidden" scope="col">
                Season / Era
              </th>
              <th className="py-3 pr-4 font-medium" scope="col">
                Size
              </th>
              <th className="py-3 text-right font-medium" scope="col">
                State
              </th>
            </tr>
          </thead>
          <tbody>
            {pieces.map((piece, index) => (
              <ArchiveRow
                key={piece.id}
                number={first + index}
                onHover={onHover}
                piece={piece}
              />
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
