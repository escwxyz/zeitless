import {
  createFileRoute,
  getRouteApi,
  Link,
  useRouter,
} from "@tanstack/react-router";
import { z } from "zod";

import { readStoredCart } from "@/atoms/cart";
import {
  CartLineItems,
  UnavailableBanner,
} from "@/components/shop/cart/cart-line-items";
import { CheckoutSummary } from "@/components/shop/cart/checkout-summary";
import { useCart } from "@/hooks/use-cart";
import { storefront } from "@/mocks/storefront";
import { getCountries } from "@/modules/ecommerce/shipping/shipping.function";

const route = getRouteApi("/_frontend/cart");

function CartPage() {
  const { countries, pieces, currency, currencies, quote } =
    route.useLoaderData();

  const { country = "" } = route.useSearch();
  const navigate = route.useNavigate();
  const router = useRouter();
  const cart = useCart();

  const buyable = pieces.filter((piece) => piece.buyable);
  const gone = pieces.filter((piece) => !piece.buyable);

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
          <Link className="btn-primary" to="/">
            Browse Catalogue
          </Link>
        </div>
      ) : (
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <CartLineItems onRemove={remove} pieces={buyable} />
          <CheckoutSummary
            buyable={buyable}
            countries={countries}
            country={country}
            currencies={currencies}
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
  validateSearch: z.object({ country: z.string().optional() }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps: { country } }) => {
    const [countries, cart, quote] = await Promise.all([
      getCountries(),
      storefront.cart(readStoredCart()),
      country === undefined || country === ""
        ? null
        : storefront.shippingQuote(country),
    ]);

    return { countries, ...cart, quote };
  },
  component: CartPage,
  head: () => ({ meta: [{ title: "Checkout · Zeitless" }] }),
});
