import { CaretDownIcon, CheckIcon, XIcon } from "@phosphor-icons/react";
import { getRouteApi, useMatch, useRouter } from "@tanstack/react-router";
import { Button } from "@ui-sdk/react/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxTrigger,
} from "@ui-sdk/react/combobox";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { useAtom } from "jotai";
import { useState } from "react";

import { destinationOpenAtom } from "@/atoms/ui";
import { defaultCurrency } from "@/modules/ecommerce/pricing/currencies";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { setCurrency } from "@/modules/ecommerce/pricing/currency.function";

import { setDestination } from "./destination.function";

const layout = getRouteApi("/_frontend");

const COUNTRY_KEYWORDS = new Map<string, string[]>([
  ["GB", ["UK", "Great Britain", "England", "Scotland", "Wales"]],
  ["NL", ["Holland"]],
  ["US", ["USA", "America"]],
]);

/** A button showing the chosen country, which opens a list to search. */
function CountryChoice({
  countries,
  value,
  onChange,
}: {
  countries: readonly { value: string; label: string }[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const [query, setQuery] = useState("");

  const countryLabel = (code: string) =>
    countries.find((option) => option.value === code)?.label ?? code;

  return (
    <Combobox
      autoHighlight
      itemToLabel={countryLabel}
      onOpenChange={(open) => {
        if (open) {
          setQuery("");
        }
      }}
      onOpenChangeComplete={(open) => {
        if (!open) {
          button?.focus();
        }
      }}
      onQueryChange={setQuery}
      onValueChange={onChange}
      presentation="auto"
      query={query}
      value={value}
    >
      <div className="flex flex-col gap-1.5">
        <span aria-hidden="true" className="eyebrow text-ink-muted">
          Ship to
        </span>
        <ComboboxTrigger
          aria-label={`Ship to: ${value === null ? "choose a country" : countryLabel(value)}`}
          className="editorial-input flex cursor-pointer items-center justify-between gap-3 text-left"
          ref={setButton}
        >
          <span className="truncate">
            {value === null ? "Choose a country" : countryLabel(value)}
          </span>
          <CaretDownIcon
            aria-hidden="true"
            className="text-ink-muted size-4 shrink-0"
          />
        </ComboboxTrigger>
      </div>
      <ComboboxContent
        align="start"
        anchor={button}
        side="bottom"
        sideOffset={6}
      >
        <ComboboxInput
          aria-label="Search countries"
          autoFocus
          className="placeholder:text-ink-muted border-hairline min-h-12 w-full shrink-0 border-b bg-transparent px-3.5 text-base outline-hidden"
          placeholder="Search countries"
        />
        <ComboboxEmpty className="text-ink-secondary text-sm not-empty:px-3.5 not-empty:py-4">
          No country we ship to matches your search.
        </ComboboxEmpty>
        <ComboboxList className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
          {countries.map((option) => (
            <ComboboxItem
              key={option.value}
              keywords={COUNTRY_KEYWORDS.get(option.value)}
              label={option.label}
              value={option.value}
            >
              <span>{option.label}</span>
              <ComboboxItemIndicator>
                <CheckIcon
                  aria-hidden="true"
                  className="size-3"
                  weight="bold"
                />
              </ComboboxItemIndicator>
            </ComboboxItem>
          ))}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

function CurrencyChoice({
  currencies,
  value,
  onChange,
}: {
  currencies: readonly Currency[];
  value: Currency;
  onChange: (value: Currency) => void;
}) {
  return (
    <Select
      items={[...currencies]}
      onValueChange={(next) => {
        const chosen = currencies.find((option) => option === next);

        if (chosen !== undefined) {
          onChange(chosen);
        }
      }}
      presentation="auto"
      value={value}
    >
      <div className="flex flex-col gap-1.5">
        <SelectLabel className="eyebrow text-ink-muted">Currency</SelectLabel>
        <SelectTrigger className="editorial-input flex cursor-pointer items-center justify-between gap-3 text-left">
          <SelectValue />
          <CaretDownIcon
            aria-hidden="true"
            className="text-ink-muted size-4 shrink-0"
          />
        </SelectTrigger>
      </div>
      <SelectContent align="start" side="bottom" sideOffset={6}>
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

function DestinationForm({ onSaved }: { onSaved: () => void }) {
  const shell = layout.useLoaderData();
  const router = useRouter();

  // The Cart's own form can hold another country than the visitor's destination
  const cartCountry = useMatch({
    from: "/_frontend/cart",
    shouldThrow: false,
    select: ({ search }) => search.country,
  });

  // Null until picked here. Only what the visitor picks is saved, so neither fixes the other.
  const [newCountry, setNewCountry] = useState<string | null>(null);
  const [newCurrency, setNewCurrency] = useState<Currency | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const country =
    newCountry ??
    shell.countries.find(({ value }) => value === cartCountry)?.value ??
    shell.destination?.country ??
    null;

  // What they will see once saved: a currency they never chose follows the country
  const currentCurrency =
    newCountry === null || shell.currencyChosen
      ? shell.currency
      : defaultCurrency(newCountry, shell.currencies);

  async function save() {
    setPending(true);
    setFailed(false);

    try {
      await Promise.all([
        newCountry === null
          ? null
          : setDestination({ data: { country: newCountry } }),
        newCurrency === null
          ? null
          : setCurrency({ data: { currency: newCurrency } }),
      ]);

      // The Cart's own country, in its URL or from the Account's address, would win over this one
      if (newCountry !== null && router.state.location.pathname === "/cart") {
        await router.navigate({
          to: "/cart",
          search: { country: newCountry },
          replace: true,
        });
      }

      await router.invalidate();
      onSaved();
    } catch {
      setFailed(true);
    }

    setPending(false);
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <CountryChoice
        countries={shell.countries}
        onChange={setNewCountry}
        value={country}
      />
      <CurrencyChoice
        currencies={shell.currencies}
        onChange={setNewCurrency}
        value={newCurrency ?? currentCurrency}
      />
      {failed ? (
        <p className="text-accent text-sm" role="alert">
          We couldn&apos;t save your choice. Try again in a moment.
        </p>
      ) : null}
      <Button className="btn-primary w-full" disabled={pending} type="submit">
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}

/** Where a visitor sets the country Orders ship to and the currency they see. */
export function DestinationDialog() {
  const [open, setOpen] = useAtom(destinationOpenAtom);

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogBackdrop />
      <DialogContent className="fixed inset-0 z-50 m-auto flex h-fit max-h-dvh w-[calc(100%-2.5rem)] max-w-md flex-col gap-6 overflow-y-auto p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <DialogTitle className="font-editorial text-title">
              Destination &amp; currency
            </DialogTitle>
            <DialogDescription className="text-ink-secondary text-sm text-pretty">
              Sets the Shipping Rate in your Cart and the currency of every
              Price.
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Close destination and currency"
            className="text-ink-secondary hover:text-ink -mt-2 -mr-3 inline-flex size-11 shrink-0 items-center justify-center transition-colors"
          >
            <XIcon aria-hidden="true" className="size-4" />
          </DialogClose>
        </div>
        <DestinationForm
          onSaved={() => {
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
