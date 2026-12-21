import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";

import { useCart } from "@/hooks/use-cart";
import { getPiece } from "@/modules/ecommerce/catalogue/catalogue.function";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import { CurrencySwitcher } from "@/modules/ecommerce/pricing/currency-switcher.component";

const route = getRouteApi("/_frontend/pieces/$slug");

function Detail({ label, value }: { label: string; value: string | null }) {
  return value === null ? null : (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

function AddToCart({ pieceId }: { pieceId: string }) {
  const cart = useCart();

  return cart.has(pieceId) ? (
    <Link className="rounded border px-3 py-2 text-center" to="/cart">
      In your Cart: check out
    </Link>
  ) : (
    <button
      className="bg-primary text-primary-foreground rounded px-3 py-2"
      onClick={() => {
        cart.add(pieceId);
      }}
      type="button"
    >
      Add to Cart
    </button>
  );
}

function PiecePage() {
  const { piece, currency, currencies } = route.useLoaderData();

  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 py-8 md:grid-cols-2">
      <section className="flex flex-col gap-4">
        {piece.photos.map((photo) => (
          <img
            alt={photo.alt}
            className="w-full object-cover"
            key={photo.url}
            src={photo.url}
          />
        ))}
      </section>
      <section className="flex flex-col gap-4">
        <p className="text-sm uppercase">{piece.brands.join(" × ")}</p>
        <h1 className="text-2xl font-semibold">{piece.title}</h1>
        <div className="flex items-center justify-between">
          <PiecePrice piece={piece} />
          {piece.price === null ? null : (
            <CurrencySwitcher currencies={currencies} currency={currency} />
          )}
        </div>
        {piece.state === "scheduled" && piece.drop !== null ? (
          <p>
            Part of{" "}
            <Link
              className="underline"
              params={{ slug: piece.drop.slug }}
              to="/drops/$slug"
            >
              {piece.drop.name}
            </Link>
            , released {new Date(piece.drop.releaseAt).toLocaleString("en")}.
          </p>
        ) : null}
        {piece.reserved ? (
          <p className="text-muted-foreground">
            Someone is checking out with this Piece. If they don&apos;t pay, it
            becomes available again.
          </p>
        ) : null}
        {piece.buyable ? <AddToCart pieceId={piece.id} /> : null}
        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
          <Detail label="Size Label" value={piece.sizeLabel} />
          <Detail label="Condition" value={piece.condition} />
          <Detail label="Fit" value={piece.fit} />
          <Detail label="Category" value={piece.category} />
          <Detail label="Season" value={piece.season} />
          <Detail label="Era" value={piece.era} />
          <Detail
            label="Style"
            value={piece.styles.length === 0 ? null : piece.styles.join(", ")}
          />
        </dl>
        {piece.conditionNote === null ? null : (
          <p className="text-sm">{piece.conditionNote}</p>
        )}
        {piece.measurements.length === 0 ? null : (
          <table className="text-sm">
            <caption className="text-left font-medium">Measurements</caption>
            <tbody>
              {piece.measurements.map(({ name, cm }) => (
                <tr key={name}>
                  <th className="pr-4 text-left font-normal">{name}</th>
                  <td>{cm} cm</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {piece.description === null ? null : (
          <p className="whitespace-pre-line">{piece.description}</p>
        )}
      </section>
    </main>
  );
}

export const Route = createFileRoute("/_frontend/pieces/$slug")({
  loader: async ({ params }) => await getPiece({ data: { slug: params.slug } }),
  component: PiecePage,
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData?.piece.title ?? "Piece" }],
  }),
});
