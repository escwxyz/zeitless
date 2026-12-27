import {
  CaretDownIcon,
  CheckIcon,
  CurrencyDollarIcon,
  CurrencyEurIcon,
  CurrencyGbpIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useRouter } from "@tanstack/react-router";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { useTransition } from "react";

import { cn } from "@/lib/utils";

import type { Currency } from "./currencies";
import { setCurrency } from "./currency.function";

// Phosphor has no icon for the other currencies, which show the Base Currency's
const CURRENCY_ICONS: Partial<Record<Currency, Icon>> = {
  EUR: CurrencyEurIcon,
  USD: CurrencyDollarIcon,
  CAD: CurrencyDollarIcon,
  AUD: CurrencyDollarIcon,
  GBP: CurrencyGbpIcon,
};

export function CurrencySwitcher({
  currency,
  currencies,
  className,
  iconOnly = false,
}: {
  currency: Currency;
  currencies: readonly Currency[];
  className?: string;
  iconOnly?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const CurrencyIcon = CURRENCY_ICONS[currency] ?? CurrencyEurIcon;

  function handleValueChange(value: string | null) {
    const next = currencies.find((option) => option === value);

    if (next === undefined || next === currency) {
      return;
    }

    startTransition(async () => {
      await setCurrency({ data: { currency: next } });
      await router.invalidate();
    });
  }

  return (
    <Select
      disabled={pending}
      items={[...currencies]}
      onValueChange={handleValueChange}
      presentation="auto"
      value={currency}
    >
      <SelectLabel className="sr-only">Currency</SelectLabel>
      <SelectTrigger
        aria-label={`Currency: ${currency}`}
        className={cn(
          "cursor-pointer",
          !iconOnly &&
            "meta-mono text-ink-secondary hover:text-ink data-open:border-hairline-strong inline-flex min-h-10 items-center gap-1.5 border border-transparent px-2 transition-colors",
          pending && "opacity-50",
          className
        )}
      >
        {iconOnly ? (
          <CurrencyIcon aria-hidden="true" className="size-6" weight="light" />
        ) : (
          <>
            <SelectValue />
            <CaretDownIcon
              aria-hidden="true"
              className="size-3"
              weight="bold"
            />
          </>
        )}
      </SelectTrigger>
      <SelectContent align="end" side="bottom" sideOffset={6}>
        {currencies.map((option) => (
          <SelectItem key={option} value={option}>
            <span>{option}</span>
            <SelectItemIndicator>
              <CheckIcon aria-hidden="true" className="size-3" weight="bold" />
            </SelectItemIndicator>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
