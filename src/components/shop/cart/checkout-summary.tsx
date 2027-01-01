import { useEffect, useState } from "react";

import { AddressFields } from "@/components/shop/address/address-fields";
import { useAddressForm } from "@/components/shop/address/address-form";
import { DestinationButton } from "@/components/shop/destination-button";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import { startCheckout } from "@/modules/ecommerce/checkout/checkout.function";
import type { CheckoutResult } from "@/modules/ecommerce/checkout/checkout.function";
import { deliverySchema } from "@/modules/ecommerce/checkout/checkout.schema";
import type { DeliveryInput } from "@/modules/ecommerce/checkout/checkout.schema";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { formatMoney } from "@/modules/ecommerce/pricing/money";
import type { Money } from "@/modules/ecommerce/pricing/money";
import {
  addressInput,
  blankAddress,
} from "@/modules/ecommerce/shipping/address.schema";
import type {
  Address,
  AddressKind,
} from "@/modules/ecommerce/shipping/address.schema";
import { COUNTRY_OPTIONS } from "@/modules/ecommerce/shipping/countries";
import type { ShippingQuote } from "@/modules/ecommerce/shipping/shipping.function";
import { capture } from "@/modules/system/analytics/analytics";
import { totalProperties } from "@/modules/system/analytics/analytics-events";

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
  addresses,
  buyable,
  countries,
  country,
  currency,
  quote,
  onCountryChange,
  onRemoveUnavailable,
}: {
  /** Signed in, the Order always goes to the Account's own address */
  accountEmail: string | undefined;
  /** What the Account keeps, to start from. */
  addresses: Record<AddressKind, Address | null> | null;
  buyable: readonly PieceView[];
  countries: readonly { value: string; label: string }[];
  country: string;
  currency: Currency;
  quote: ShippingQuote | null;
  onCountryChange: (country: string) => void;
  onRemoveUnavailable: (...ids: string[]) => void;
}) {
  const [message, setMessage] = useState<string | null>(null);

  const savedShipping = addresses?.shippingAddress ?? null;

  const savedInvoice =
    addresses === null || addresses.invoiceAddress === null
      ? null
      : addressInput(addresses.invoiceAddress);

  const defaultValues: DeliveryInput = {
    email: accountEmail ?? "",
    // A street in another country than the chosen one would be wrong
    shippingAddress:
      savedShipping?.country === country
        ? addressInput(savedShipping)
        : blankAddress(country),
    invoiceAddress: savedInvoice,
  };

  const subtotal = sum(
    buyable.flatMap(({ price }) => (price === null ? [] : [price])),
    currency
  );

  const total =
    quote === null ? subtotal : sum([subtotal, quote.shipping], currency);

  const form = useAddressForm({
    defaultValues,
    validators: { onSubmit: deliverySchema },
    listeners: {
      onChange({ fieldApi, formApi }) {
        if (fieldApi.name === "shippingAddress.country") {
          onCountryChange(formApi.state.values.shippingAddress.country);
        }
      },
    },
    async onSubmit({ value }) {
      setMessage(null);

      try {
        const result = await startCheckout({
          data: {
            delivery: value,
            pieces: buyable.map(({ id }) => id),
            currency,
          },
        });

        if (result.kind === "started") {
          capture("checkout:payment_start", {
            ...totalProperties(total, buyable.length),
            shipping_country: value.shippingAddress.country,
          });
          window.location.assign(result.url);

          return;
        }

        capture("checkout:payment_start_fail", { fail_reason: result.kind });

        if (result.kind === "unavailable") {
          onRemoveUnavailable(...result.pieces);
        }

        setMessage(checkoutProblem(result));
      } catch {
        capture("checkout:payment_start_fail", { fail_reason: "error" });
        setMessage("We could not start your Checkout. Please try again.");
      }
    },
  });

  // The destination dialog changes it from outside the form, which keeps what was typed
  useEffect(() => {
    form.setFieldValue("shippingAddress.country", country, {
      dontRunListeners: true,
      dontUpdateMeta: true,
    });
  }, [country, form]);

  return (
    <form
      className="border-hairline bg-surface-elevated flex flex-col gap-6 self-start border p-6 sm:p-8 lg:col-span-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="border-hairline flex items-center justify-between gap-4 border-b pb-4">
        <h2 className="eyebrow text-ink">Delivery &amp; Summary</h2>
        <DestinationButton className="-my-2 -mr-2.5" />
      </div>

      <div className="flex flex-col gap-5">
        <form.AppField name="email">
          {(field) => (
            <field.TextField
              autoComplete="email"
              hint="Order confirmation and private tracking link are sent here."
              label="Email Address"
              placeholder="you@example.com"
              problem="Enter an email address in the format you@example.com."
              readOnly={accountEmail !== undefined}
              required
              type="email"
            />
          )}
        </form.AppField>

        <AddressFields
          countries={countries}
          fields="shippingAddress"
          form={form}
          purpose="shipping"
        />
      </div>

      <form.Subscribe selector={({ values }) => values.invoiceAddress === null}>
        {(sameAddress) => (
          <section
            aria-label="Invoice address"
            className="border-hairline flex flex-col gap-5 border-t pt-5"
          >
            <label className="text-ink flex min-h-11 items-center gap-3 text-sm">
              <input
                checked={sameAddress}
                className="accent-ink size-4 shrink-0"
                onChange={(event) => {
                  form.setFieldValue(
                    "invoiceAddress",
                    event.target.checked
                      ? null
                      : (savedInvoice ?? blankAddress(country))
                  );
                }}
                type="checkbox"
              />
              Invoice address is the same as shipping
            </label>
            {sameAddress ? null : (
              <AddressFields
                countries={COUNTRY_OPTIONS}
                fields="invoiceAddress"
                form={form}
                purpose="billing"
              />
            )}
          </section>
        )}
      </form.Subscribe>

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
              {formatMoney(total)}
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

      <form.Subscribe selector={({ isSubmitting }) => isSubmitting}>
        {(pending) => (
          <button
            className="btn-primary w-full"
            disabled={pending || quote === null}
            type="submit"
          >
            {pending ? "Placing Hold…" : "Continue to Payment"}
          </button>
        )}
      </form.Subscribe>
    </form>
  );
}
