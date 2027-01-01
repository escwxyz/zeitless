import { XIcon } from "@phosphor-icons/react";
import { getRouteApi, Link, useRouter } from "@tanstack/react-router";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ui-sdk/react/drawer";
import { useAtom, useSetAtom } from "jotai";
import { useEffect, useState } from "react";

import { missingFrom } from "@/atoms/cart";
import { cartOpenAtom, destinationOpenAtom } from "@/atoms/ui";
import { ProtectedImage } from "@/components/shop/protected-image";
import { useCart } from "@/hooks/use-cart";
import { imageUrl } from "@/lib/image-url";
import { cn } from "@/lib/utils";
import { getCartPieces } from "@/modules/ecommerce/catalogue/catalogue.function";
import type { CartPieces } from "@/modules/ecommerce/catalogue/catalogue.function";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import { formatMoney } from "@/modules/ecommerce/pricing/money";
import { getShippingQuote } from "@/modules/ecommerce/shipping/shipping.function";
import type { ShippingQuote } from "@/modules/ecommerce/shipping/shipping.function";
import { capture } from "@/modules/system/analytics/analytics";
import { pieceProperties } from "@/modules/system/analytics/analytics-events";

import { RollNumber } from "./motion/roll-number";

const layout = getRouteApi("/_frontend");

export function cartProblem(piece: PieceView): string | null {
  if (piece.buyable) {
    return null;
  }

  if (piece.reserved) {
    return "Held in another Checkout";
  }

  return piece.state === "scheduled" ? "Scheduled for Drop" : "Sold";
}

function CartRow({
  piece,
  onRemove,
  onOpen,
}: {
  piece: PieceView;
  onRemove: () => void;
  onOpen: () => void;
}) {
  const [photo] = piece.photos;
  const problem = cartProblem(piece);

  return (
    <li className="border-hairline flex gap-4 border-b py-5">
      <Link
        className="aspect-piece bg-surface-subtle block w-20 shrink-0 overflow-hidden"
        onClick={onOpen}
        params={{ slug: piece.slug }}
        to="/pieces/$slug"
      >
        {photo === undefined ? null : (
          <ProtectedImage
            alt={photo.alt}
            className={cn(
              "size-full object-cover",
              problem !== null && "opacity-60 grayscale"
            )}
            src={imageUrl(photo.url, 320)}
          />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="eyebrow text-ink-muted truncate">
          {piece.brands.join(" × ")}
        </span>
        <Link
          className="text-ink hover:text-ink-secondary truncate text-sm font-medium transition-colors"
          onClick={onOpen}
          params={{ slug: piece.slug }}
          to="/pieces/$slug"
        >
          {piece.title}
        </Link>
        <span className="meta-mono text-ink-muted">
          Size {piece.sizeLabel} · {piece.condition}
        </span>
        {problem === null ? null : (
          <span className="eyebrow text-accent mt-1 inline-flex items-center gap-2">
            <span aria-hidden="true" className="status-dot" />
            {problem}
          </span>
        )}
      </div>
      <div className="flex flex-col items-end justify-between gap-2">
        <PiecePrice className="text-sm" piece={piece} />
        <button
          aria-label={`Remove ${piece.title} from Cart`}
          className="eyebrow text-ink-muted hover:text-ink min-h-9 transition-colors"
          onClick={onRemove}
          type="button"
        >
          Remove
        </button>
      </div>
    </li>
  );
}

/** What the Cart costs delivered to the visitor's destination, which they can change here. */
function CartTotals({
  subtotal,
  quote,
  onClose,
}: {
  subtotal: number;
  quote: ShippingQuote;
  onClose: () => void;
}) {
  const { currency, destination } = layout.useLoaderData();
  const openDestination = useSetAtom(destinationOpenAtom);
  const unknownRate = destination === null ? "—" : "Not available";

  return (
    <>
      <dl className="meta-mono flex flex-col gap-2 text-sm">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-ink-secondary">Pieces</dt>
          <dd className="text-ink">
            {formatMoney({ amount: subtotal, currency })}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-ink-secondary">
            Shipping ·{" "}
            <button
              aria-label={`Change destination: ${destination?.name ?? "none chosen"}`}
              className="hover:text-ink cursor-pointer text-left underline underline-offset-4 transition-colors"
              onClick={() => {
                onClose();
                openDestination(true);
              }}
              type="button"
            >
              {destination?.name ?? "Choose a country"}
            </button>
          </dt>
          <dd className="text-ink shrink-0">
            {quote === null ? unknownRate : formatMoney(quote.shipping)}
          </dd>
        </div>
        {quote === null ? null : (
          <div className="border-hairline flex items-baseline justify-between gap-4 border-t pt-3">
            <dt className="eyebrow text-ink">Total</dt>
            <dd className="text-ink text-lg font-medium">
              {formatMoney({
                amount: subtotal + quote.shipping.amount,
                currency,
              })}
            </dd>
          </div>
        )}
      </dl>
      <p className="text-ink-muted text-xs leading-relaxed">
        {destination !== null && quote === null
          ? "We do not ship to this destination yet. "
          : "One flat Shipping Rate per Order. "}
        Margin Scheme applies — all prices are final.
        {quote?.dutiesOnDelivery === true
          ? " Import duties and local taxes are paid on delivery."
          : null}
      </p>
    </>
  );
}

function CartContents({ onClose }: { onClose: () => void }) {
  const { destination } = layout.useLoaderData();
  const router = useRouter();
  const cart = useCart();
  const [result, setResult] = useState<CartPieces | null>(null);
  const [quote, setQuote] = useState<ShippingQuote>(null);
  const country = destination?.country;
  const { remove } = cart;
  const ids = cart.pieces.join(",");

  useEffect(() => {
    let current = true;

    async function read() {
      const wanted = ids === "" ? [] : ids.split(",");

      const [found, shipping] = await Promise.all([
        getCartPieces({ data: { ids: wanted } }),
        country === undefined ? null : getShippingQuote({ data: { country } }),
      ]);

      if (!current) {
        return;
      }

      setResult(found);
      setQuote(shipping);

      const missing = missingFrom(wanted, found.pieces);

      if (missing.length > 0) {
        remove(...missing);
      }
    }

    void read();

    return () => {
      current = false;
    };
  }, [country, ids, remove]);

  // A removed Piece goes at once, before the Cart has been read again
  const pieces = (result?.pieces ?? []).filter((piece) => cart.has(piece.id));
  const buyable = pieces.filter((piece) => piece.buyable);

  const subtotal = buyable.reduce(
    (total, { price }) => total + (price?.amount ?? 0),
    0
  );

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 sm:px-6">
        {cart.pieces.length === 0 ? (
          <div className="flex h-full flex-col items-start justify-center gap-5 py-12">
            <p className="font-editorial text-title text-ink">
              Your Cart is empty.
            </p>
            <p className="text-ink-secondary max-w-xs text-sm text-pretty">
              Every Piece in the archive is one of one. Explore the current
              catalogue to add a Piece.
            </p>
            <Link className="btn-secondary btn-sm" onClick={onClose} to="/shop">
              Browse Catalogue
            </Link>
          </div>
        ) : (
          <ul aria-busy={result === null}>
            {result === null
              ? cart.pieces.map((id) => (
                  <li
                    className="border-hairline flex gap-4 border-b py-5"
                    key={id}
                  >
                    <div className="aspect-piece bg-surface-subtle w-20 shrink-0 animate-pulse" />
                    <div className="flex flex-1 flex-col gap-2 py-1">
                      <div className="bg-surface-subtle h-3 w-24 animate-pulse" />
                      <div className="bg-surface-subtle h-4 w-44 animate-pulse" />
                      <div className="bg-surface-subtle h-3 w-16 animate-pulse" />
                    </div>
                  </li>
                ))
              : pieces.map((piece) => (
                  <CartRow
                    key={piece.id}
                    onOpen={onClose}
                    onRemove={() => {
                      capture("cart:piece_remove", pieceProperties(piece));
                      cart.remove(piece.id);
                      void router.invalidate({
                        filter: (match) => match.routeId === "/_frontend/cart",
                      });
                    }}
                    piece={piece}
                  />
                ))}
          </ul>
        )}
      </div>

      {buyable.length === 0 ? null : (
        <div className="safe-pb-5 border-hairline bg-surface-elevated flex flex-col gap-4 border-t px-5 pt-5 sm:px-6">
          <CartTotals onClose={onClose} quote={quote} subtotal={subtotal} />
          <Link className="btn-primary w-full" onClick={onClose} to="/cart">
            Proceed to Checkout
          </Link>
        </div>
      )}
    </>
  );
}

export function CartPanel() {
  const [open, setOpen] = useAtom(cartOpenAtom);
  const { currency, destination } = layout.useLoaderData();
  const cart = useCart();

  const close = () => {
    setOpen(false);
  };

  return (
    <Drawer onOpenChange={setOpen} open={open} side="right">
      <DrawerBackdrop />
      <DrawerContent className="flex h-dvh w-full max-w-[440px] flex-col border-l shadow-2xl">
        <div className="border-hairline flex items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div className="flex flex-col gap-0.5">
            <DrawerTitle className="eyebrow text-ink flex items-center gap-2">
              <span>Cart</span>
              <span className="meta-mono text-ink-muted">
                (<RollNumber pad={2} value={cart.pieces.length} />)
              </span>
            </DrawerTitle>
            <DrawerDescription className="text-ink-muted text-xs">
              Nothing is reserved until you check out.
            </DrawerDescription>
          </div>
          <DrawerClose
            aria-label="Close Cart"
            className="text-ink-secondary hover:text-ink inline-flex size-11 items-center justify-center transition-colors"
          >
            <XIcon aria-hidden="true" className="size-4" />
          </DrawerClose>
        </div>

        <CartContents
          key={`${currency} ${destination?.country}`}
          onClose={close}
        />
      </DrawerContent>
    </Drawer>
  );
}
