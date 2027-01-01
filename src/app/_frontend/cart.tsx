import {
  createFileRoute,
  getRouteApi,
  Link,
  useRouter,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";

import { missingFrom, readStoredCart } from "@/atoms/cart";
import {
  CartLineItems,
  UnavailableBanner,
} from "@/components/shop/cart/cart-line-items";
import { CheckoutSummary } from "@/components/shop/cart/checkout-summary";
import { useCart, useRemoveFromCart } from "@/hooks/use-cart";
import { getCartPieces } from "@/modules/ecommerce/catalogue/catalogue.function";
import { getAccountAddresses } from "@/modules/ecommerce/shipping/account-addresses.function";
import { getShippingQuote } from "@/modules/ecommerce/shipping/shipping.function";
import { countryCode } from "@/modules/ecommerce/shipping/shipping.schema";
import { pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/cart");
const layout = getRouteApi("/_frontend");

function CartPage() {
  const { addresses, country, pieces, missing, currency, quote } =
    route.useLoaderData();

  const { countries } = layout.useLoaderData();

  const { currentUser } = route.useRouteContext();
  const navigate = route.useNavigate();
  const router = useRouter();
  const cart = useCart();
  const removeFromCart = useRemoveFromCart();

  useEffect(() => {
    if (missing.length > 0) {
      removeFromCart(...missing);
    }
  }, [missing, removeFromCart]);

  // A removed Piece goes at once, before the loader has read the Cart again
  const inCart = pieces.filter((piece) => cart.has(piece.id));
  const buyable = inCart.filter((piece) => piece.buyable);
  const gone = inCart.filter((piece) => !piece.buyable);

  function remove(...ids: string[]) {
    cart.remove(...ids);
    void router.invalidate();
  }

  return (
    <main
      className="mx-auto flex max-w-[1440px] flex-col gap-10 px-5 pt-12 pb-16 md:px-10 md:pt-16"
      id="main"
    >
      <header className="border-hairline flex flex-col gap-3 border-b pb-8">
        <p className="eyebrow text-ink-muted">
          Cart · {String(buyable.length).padStart(2, "0")}{" "}
          {buyable.length === 1 ? "Piece" : "Pieces"}
        </p>
        <h1 className="font-editorial text-display text-ink">Checkout</h1>
        <p className="text-ink-secondary max-w-[58ch] text-sm text-pretty">
          Nothing is reserved until you start Checkout. Once started, a Hold
          keeps all Pieces in your Cart for 30 minutes while you complete
          payment.
        </p>
      </header>

      <UnavailableBanner
        onRemoveAll={() => {
          remove(...gone.map(({ id }) => id));
        }}
        pieces={gone}
      />

      {buyable.length === 0 ? (
        <div className="flex flex-col items-start gap-6 py-12">
          <p className="font-editorial text-title text-ink">
            Your Cart is empty.
          </p>
          <p className="text-ink-secondary max-w-md text-sm">
            Explore the current catalogue to add one-of-one archive Pieces.
          </p>
          <Link className="btn-primary" to="/shop">
            Browse Catalogue
          </Link>
        </div>
      ) : (
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <CartLineItems onRemove={remove} pieces={buyable} />
          <CheckoutSummary
            accountEmail={currentUser?.email}
            addresses={addresses}
            buyable={buyable}
            countries={countries}
            country={country ?? ""}
            currency={currency}
            onCountryChange={(nextCountry) => {
              void navigate({
                search: { country: nextCountry },
                replace: true,
              });
            }}
            onRemoveUnavailable={remove}
            quote={quote}
          />
        </div>
      )}
    </main>
  );
}

export const Route = createFileRoute("/_frontend/cart")({
  ssr: false,
  validateSearch: z.object({
    // Chosen for this Cart only. One the shop doesn't ship to falls back to the Account's address,
    // then to the visitor's destination.
    country: countryCode.optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps, parentMatchPromise }) => {
    const ids = readStoredCart();

    const [{ loaderData: shell }, addresses] = await Promise.all([
      parentMatchPromise,
      context.currentUser === null ? null : getAccountAddresses(),
    ]);

    const country =
      [deps.country, addresses?.shippingAddress?.country].find(
        (code) => shell?.countries.some(({ value }) => value === code) === true
      ) ?? shell?.destination?.country;

    const [cart, quote] = await Promise.all([
      getCartPieces({ data: { ids } }),
      country === undefined ? null : getShippingQuote({ data: { country } }),
    ]);

    return {
      addresses,
      country,
      ...cart,
      missing: missingFrom(ids, cart.pieces),
      quote,
    };
  },
  // Always read when opened: another Customer may have taken a Piece since
  preload: false,
  component: CartPage,
  head: ({ matches }) => pageSeo(matches, { title: "Checkout", noIndex: true }),
});
