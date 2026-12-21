import { useRouter } from "@tanstack/react-router";
import { useTransition } from "react";

import type { Currency } from "./currencies";
import { setCurrency } from "./currency.function";

/** Lets the visitor see prices in another of the shop's currencies. */
export function CurrencySwitcher({
  currency,
  currencies,
}: {
  currency: Currency;
  currencies: readonly Currency[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const next = currencies.find((option) => option === event.target.value);

    if (next === undefined) {
      return;
    }

    startTransition(async () => {
      await setCurrency({ data: { currency: next } });
      await router.invalidate();
    });
  }

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="sr-only">Currency</span>
      <select
        className="rounded border px-2 py-1"
        disabled={pending}
        onChange={onChange}
        value={currency}
      >
        {currencies.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}
