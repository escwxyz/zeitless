import { CaretDownIcon } from "@phosphor-icons/react";
import { useState, useTransition } from "react";

import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import { startCheckout } from "@/modules/ecommerce/checkout/checkout.function";
import type { CheckoutResult } from "@/modules/ecommerce/checkout/checkout.function";
import { parseEmailForm } from "@/modules/ecommerce/checkout/checkout.schema";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { CurrencySwitcher } from "@/modules/ecommerce/pricing/currency-switcher.component";
import { formatMoney } from "@/modules/ecommerce/pricing/money";
import type { Money } from "@/modules/ecommerce/pricing/money";
import type { ShippingQuote } from "@/modules/ecommerce/shipping/shipping.function";

const sum = (amounts: readonly Money[], currency: Currency): Money => ({
  amount: amounts.reduce((total, { amount }) => total + amount, 0),
  currency,
});

function checkoutProblem(
  result: Exclude<CheckoutResult, { kind: "started" }>
): string {
  if (result.kind === "error") {
    return result.message;
  }

  if (result.kind === "unavailable") {
    return "Some Pieces in your Cart were just claimed by another Customer, so we removed them. Review the remaining Pieces and try again.";
  }

  const already =
    result.alreadyBought > 0
      ? `, and you already have ${result.alreadyBought}`
      : "";

  return `You can buy at most ${result.limit} Pieces from ${result.drop.name}${already}. Remove some from your Cart to continue.`;
}

export function CheckoutSummary({
  accountEmail,
  buyable,
  countries,
  country,
  currency,
  currencies,
  quote,
  onCountryChange,
  onRemoveUnavailable,
}: {
  /** Signed in, the Order always goes to the Account's own address */
  accountEmail: string | undefined;
  buyable: readonly PieceView[];
  countries: readonly { value: string; label: string }[];
  country: string;
  currency: Currency;
  currencies: readonly Currency[];
  quote: ShippingQuote | null;
  onCountryChange: (country: string) => void;
  onRemoveUnavailable: (...ids: string[]) => void;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const subtotal = sum(
    buyable.flatMap(({ price }) => (price === null ? [] : [price])),
    currency
  );

  function onSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (quote === null) {
      return;
    }

    const form = parseEmailForm(new FormData(event.currentTarget));

    if (!form.success) {
      setMessage(form.error.issues[0]?.message ?? "Check your details.");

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
        onRemoveUnavailable(...result.pieces);
      }

      setMessage(checkoutProblem(result));
    });
  }

  return (
    <form
      className="border-hairline bg-surface-elevated flex flex-col gap-6 self-start border p-6 sm:p-8 lg:col-span-5"
      onSubmit={onSubmit}
    >
      <div className="border-hairline flex items-center justify-between gap-4 border-b pb-4">
        <h2 className="eyebrow text-ink">Delivery &amp; Summary</h2>
        <CurrencySwitcher currencies={currencies} currency={currency} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="eyebrow text-ink-muted" htmlFor="checkout-email">
          Email Address
        </label>
        <span className="text-ink-muted text-xs" id="checkout-email-hint">
          Order confirmation and private tracking link are sent here.
        </span>
        <input
          aria-describedby="checkout-email-hint"
          autoComplete="email"
          className="editorial-input read-only:bg-surface-subtle"
          defaultValue={accountEmail}
          id="checkout-email"
          name="email"
          placeholder="you@example.com"
          readOnly={accountEmail !== undefined}
          required
          type="email"
        />
        <span className="field-error-text">
          Enter an email address in the format you@example.com.
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="eyebrow text-ink-muted" htmlFor="checkout-country">
          Destination Country
        </label>
        <span className="relative">
          <select
            className="editorial-input appearance-none pr-10"
            id="checkout-country"
            onChange={(event) => {
              onCountryChange(event.target.value);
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
          <CaretDownIcon
            aria-hidden="true"
            className="text-ink-muted pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2"
          />
        </span>
      </div>

      <dl className="meta-mono border-hairline flex flex-col gap-2.5 border-t pt-5 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-ink-secondary">Pieces</dt>
          <dd className="text-ink">{formatMoney(subtotal)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-ink-secondary">
            Shipping{quote === null ? "" : ` · ${quote.zone}`}
          </dt>
          <dd className="text-ink-secondary">
            {quote === null ? "Select country" : formatMoney(quote.shipping)}
          </dd>
        </div>
        {quote === null ? null : (
          <div className="border-hairline mt-1 flex items-baseline justify-between gap-4 border-t pt-4">
            <dt className="eyebrow text-ink">Total</dt>
            <dd className="meta-mono text-ink text-xl font-medium">
              {formatMoney(sum([subtotal, quote.shipping], currency))}
            </dd>
          </div>
        )}
      </dl>

      {country !== "" && quote === null ? (
        <output className="text-accent text-xs font-medium">
          We do not ship to this destination yet. Choose another country.
        </output>
      ) : null}

      {quote?.dutiesOnDelivery === true ? (
        <p className="bg-surface-subtle text-ink-secondary p-3.5 text-xs leading-relaxed">
          Parcels ship from Germany. Import duties and local taxes outside the
          EU are paid on delivery and are not included in this total.
        </p>
      ) : null}

      {message === null ? null : (
        <p className="text-accent text-xs font-medium" role="alert">
          {message}
        </p>
      )}

      <button
        className="btn-primary w-full"
        disabled={pending || quote === null}
        type="submit"
      >
        {pending ? "Placing Hold…" : "Continue to Payment"}
      </button>
    </form>
  );
}
