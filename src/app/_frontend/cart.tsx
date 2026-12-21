import {
  createFileRoute,
  getRouteApi,
  Link,
  useRouter,
} from "@tanstack/react-router";
import { useState, useTransition } from "react";
import { z } from "zod";

import { readStoredCart } from "@/atoms/cart";
import { useCart } from "@/hooks/use-cart";
import { getCartPieces } from "@/modules/ecommerce/catalogue/catalogue.function";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import { startCheckout } from "@/modules/ecommerce/checkout/checkout.function";
import { parseEmailForm } from "@/modules/ecommerce/checkout/checkout.schema";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { CurrencySwitcher } from "@/modules/ecommerce/pricing/currency-switcher.component";
import { formatMoney } from "@/modules/ecommerce/pricing/money";
import type { Money } from "@/modules/ecommerce/pricing/money";
import {
  getCountries,
  getShippingQuote,
} from "@/modules/ecommerce/shipping/shipping.function";

const route = getRouteApi("/_frontend/cart");

type CheckoutResult = Awaited<ReturnType<typeof startCheckout>>;

const sum = (amounts: readonly Money[], currency: Currency): Money => ({
  amount: amounts.reduce((total, { amount }) => total + amount, 0),
  currency,
});

/** What to tell the Customer when their Checkout didn't start. */
function checkoutProblem(
  result: Exclude<CheckoutResult, { kind: "started" }>
): string {
  if (result.kind === "error") {
    return result.message;
  }

  if (result.kind === "unavailable") {
    return "Some Pieces in your Cart were just taken by someone else, so we removed them. Check the rest and try again.";
  }

  const already =
    result.alreadyBought > 0
      ? `, and you already have ${result.alreadyBought}`
      : "";

  return `You can buy at most ${result.limit} Pieces from ${result.drop.name}${already}. Remove some from your Cart to continue.`;
}

function CartPage() {
  const { countries, pieces, currency, currencies, quote } =
    route.useLoaderData();

  const { country = "" } = route.useSearch();
  const navigate = route.useNavigate();
  const router = useRouter();
  const cart = useCart();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const buyable = pieces.filter((piece) => piece.buyable);
  const gone = pieces.filter((piece) => !piece.buyable);

  const subtotal = sum(
    buyable.flatMap(({ price }) => (price === null ? [] : [price])),
    currency
  );

  function remove(...ids: string[]) {
    cart.remove(...ids);
    void router.invalidate();
  }

  function onSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (quote === null) {
      return;
    }

    const form = parseEmailForm(new FormData(event.currentTarget));

    if (!form.success) {
      setMessage(form.error.issues[0]?.message ?? "Check the form.");

      return;
    }

    startTransition(async () => {
      const result = await startCheckout({
        data: {
          email: form.data.email,
          pieces: buyable.map(({ id }) => id),
          country,
          currency,
        },
      });

      if (result.kind === "started") {
        window.location.assign(result.url);

        return;
      }

      if (result.kind === "unavailable") {
        remove(...result.pieces);
      }

      setMessage(checkoutProblem(result));
    });
  }

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Your Cart</h1>
        <CurrencySwitcher currencies={currencies} currency={currency} />
      </div>
      <p className="text-muted-foreground text-sm">
        Pieces in your Cart aren&apos;t reserved. They are held for you for 30
        minutes once you check out.
      </p>
      {gone.length === 0 ? null : (
        <output className="rounded border p-3 text-sm">
          No longer available: {gone.map(({ title }) => title).join(", ")}.{" "}
          <button
            className="underline"
            onClick={() => {
              remove(...gone.map(({ id }) => id));
            }}
            type="button"
          >
            Remove them
          </button>
        </output>
      )}
      {buyable.length === 0 ? (
        <p>
          Your Cart is empty.{" "}
          <Link className="underline" to="/">
            Browse Pieces
          </Link>
        </p>
      ) : (
        <>
          <ul className="flex flex-col divide-y">
            {buyable.map((piece) => (
              <li
                className="flex items-center justify-between py-3"
                key={piece.id}
              >
                <Link params={{ slug: piece.slug }} to="/pieces/$slug">
                  {piece.brands.join(" × ")} {piece.title} ({piece.sizeLabel})
                </Link>
                <span className="flex items-center gap-4">
                  <PiecePrice piece={piece} />
                  <button
                    className="text-sm underline"
                    onClick={() => {
                      remove(piece.id);
                    }}
                    type="button"
                  >
                    Remove
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <form className="flex flex-col gap-4" onSubmit={onSubmit}>
            <label className="flex flex-col gap-1">
              Email
              <input
                autoComplete="email"
                className="rounded border px-3 py-2"
                name="email"
                required
                type="email"
              />
            </label>
            <label className="flex flex-col gap-1">
              Ship to
              <select
                className="rounded border px-3 py-2"
                onChange={(event) => {
                  void navigate({
                    search: { country: event.target.value },
                    replace: true,
                  });
                }}
                required
                value={country}
              >
                <option disabled value="">
                  Choose a country
                </option>
                {countries.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <dl className="grid grid-cols-[1fr_max-content] gap-1 text-sm">
              <dt>Pieces</dt>
              <dd>{formatMoney(subtotal)}</dd>
              {quote === null ? null : (
                <>
                  <dt>Shipping ({quote.zone})</dt>
                  <dd>{formatMoney(quote.shipping)}</dd>
                  <dt className="font-medium">Total</dt>
                  <dd className="font-medium">
                    {formatMoney(sum([subtotal, quote.shipping], currency))}
                  </dd>
                </>
              )}
            </dl>
            {country !== "" && quote === null ? (
              <output>
                We don’t ship to this country. Choose another destination.
              </output>
            ) : null}
            {quote?.dutiesOnDelivery === true ? (
              <p className="text-sm">
                Your parcel ships from Germany. Import duties and taxes are paid
                on delivery and are not included in this total.
              </p>
            ) : null}
            {message === null ? null : (
              <p className="text-destructive" role="alert">
                {message}
              </p>
            )}
            <button
              className="bg-primary text-primary-foreground rounded px-3 py-2 disabled:opacity-50"
              disabled={pending || quote === null}
              type="submit"
            >
              {pending ? "Holding your Pieces…" : "Check out"}
            </button>
          </form>
        </>
      )}
    </main>
  );
}

export const Route = createFileRoute("/_frontend/cart")({
  // The Cart is kept in the browser, so this page loads there
  ssr: false,
  validateSearch: z.object({ country: z.string().optional() }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps: { country } }) => {
    const [countries, cart, quote] = await Promise.all([
      getCountries(),
      getCartPieces({ data: { ids: readStoredCart() } }),
      country === undefined || country === ""
        ? null
        : getShippingQuote({ data: { country } }),
    ]);

    return { countries, ...cart, quote };
  },
  component: CartPage,
  head: () => ({ meta: [{ title: "Your Cart" }] }),
});
