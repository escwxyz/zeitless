import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react";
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

export function CurrencySwitcher({
  currency,
  currencies,
  className,
}: {
  currency: Currency;
  currencies: readonly Currency[];
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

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
          "meta-mono text-ink-secondary hover:text-ink data-open:border-hairline-strong inline-flex min-h-10 cursor-pointer items-center gap-1.5 border border-transparent px-2 transition-colors",
          pending && "opacity-50",
          className
        )}
      >
        <SelectValue />
        <CaretDownIcon aria-hidden="true" className="size-3" weight="bold" />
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
