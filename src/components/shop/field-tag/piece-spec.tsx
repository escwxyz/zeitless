import { CaretDownIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";
import { Fragment } from "react";
import type { RefObject } from "react";

import type { Facets } from "@/modules/ecommerce/catalogue/catalogue.function";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { CurrencySwitcher } from "@/modules/ecommerce/pricing/currency-switcher.component";
import { ShippingRates } from "@/modules/ecommerce/shipping/shipping-rates.component";
import type { ShippingRateView } from "@/modules/ecommerce/shipping/shipping-zones.server";

import { ConditionGauge } from "./condition-gauge";
import { DetailRow } from "./detail-row";
import { Measurements } from "./measurements";
import { PieceAction } from "./piece-action";

/** Every section starts open. Values without a section on this Piece are ignored. */
const OPEN_SECTIONS = [
  "measurements",
  "provenance",
  "specifications",
  "shipping",
];

export function PieceSpec({
  piece,
  currency,
  currencies,
  facets,
  shippingRates,
  styleValue,
  actionRef,
}: {
  piece: PieceView;
  currency: Currency;
  currencies: readonly Currency[];
  facets: Facets;
  shippingRates: readonly ShippingRateView[];
  styleValue?: string;
  actionRef: RefObject<HTMLDivElement | null>;
}) {
  const when = [piece.season, piece.era]
    .filter((part) => part !== null)
    .join(" · ");

  const hasMeasurements =
    piece.measurements.length > 0 && piece.category !== null;

  return (
    <article className="flex flex-col gap-5 lg:py-2">
      <header className="flex flex-col gap-2">
        <p className="eyebrow text-ink-muted">
          {piece.brands.map((name, index) => {
            const brand = facets.brands.find(({ label }) => label === name);

            return (
              <Fragment key={name}>
                {index > 0 ? " × " : null}
                {brand ? (
                  <Link
                    className="hover:text-ink underline underline-offset-4"
                    params={{ slug: brand.value }}
                    to="/brands/$slug"
                  >
                    {name}
                  </Link>
                ) : (
                  name
                )}
              </Fragment>
            );
          })}
        </p>
        <h1 className="font-editorial text-headline text-ink">{piece.title}</h1>
        <p className="meta-mono text-ink-muted">
          Size {piece.sizeLabel}
          {piece.fit === null ? "" : ` · ${piece.fit}`}
          {when === "" ? "" : ` · ${when}`}
        </p>
      </header>

      {piece.price === null ? null : (
        <div className="border-hairline flex flex-col gap-2 border-y py-4">
          <div className="flex items-center justify-between gap-4">
            <PiecePrice className="text-2xl" piece={piece} />
            <CurrencySwitcher currencies={currencies} currency={currency} />
          </div>
          <p className="text-ink-muted text-xs">
            One of one · Whoever checks out first gets it. Margin Scheme price
            is final.
          </p>
        </div>
      )}

      <div ref={actionRef}>
        <PieceAction piece={piece} styleValue={styleValue} />
      </div>

      <ConditionGauge condition={piece.condition} note={piece.conditionNote} />

      <Accordion
        className="border-hairline border-t"
        defaultValue={OPEN_SECTIONS}
        multiple
      >
        {hasMeasurements && piece.category !== null ? (
          <AccordionItem value="measurements">
            <AccordionHeader>
              <AccordionTrigger>
                <span className="eyebrow">Measurements · Laid Flat</span>
                <CaretDownIcon aria-hidden="true" className="size-3.5" />
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel>
              <Measurements
                category={piece.category}
                embedded
                measurements={piece.measurements}
              />
            </AccordionPanel>
          </AccordionItem>
        ) : null}

        {piece.description === null ? null : (
          <AccordionItem value="provenance">
            <AccordionHeader>
              <AccordionTrigger>
                <span className="eyebrow">Item Description</span>
                <CaretDownIcon aria-hidden="true" className="size-3.5" />
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel>
              <p className="text-ink-secondary max-w-[65ch] text-sm leading-relaxed text-pretty whitespace-pre-line">
                {piece.description}
              </p>
            </AccordionPanel>
          </AccordionItem>
        )}

        <AccordionItem value="specifications">
          <AccordionHeader>
            <AccordionTrigger>
              <span className="eyebrow">Item Details</span>
              <CaretDownIcon aria-hidden="true" className="size-3.5" />
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
              <DetailRow label="Size Label">
                <span className="meta-mono text-sm">{piece.sizeLabel}</span>
              </DetailRow>
              {piece.fit === null ? null : (
                <DetailRow label="Fit">{piece.fit}</DetailRow>
              )}
              {piece.category === null ? null : (
                <DetailRow label="Category">{piece.category}</DetailRow>
              )}
              {when === "" ? null : (
                <DetailRow label="Season / Era">{when}</DetailRow>
              )}
            </dl>
          </AccordionPanel>
        </AccordionItem>

        <AccordionItem value="shipping">
          <AccordionHeader>
            <AccordionTrigger>
              <span className="eyebrow">Shipping &amp; Margin Scheme</span>
              <CaretDownIcon aria-hidden="true" className="size-3.5" />
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel>
            <div className="text-ink-secondary flex flex-col gap-2.5 text-sm leading-relaxed text-pretty">
              <p>
                Dispatched from Germany with a single flat Shipping Rate per
                Order regardless of Piece count.
              </p>
              <p>
                Sold under the German Margin Scheme (
                <span lang="de">Differenzbesteuerung</span>): VAT is not shown
                separately and every Price is final. Outside the EU, import
                duties are paid on delivery.
              </p>
            </div>
            <ShippingRates rates={shippingRates} />
          </AccordionPanel>
        </AccordionItem>
      </Accordion>

      {piece.styles.length === 0 ? null : (
        <ul aria-label="Archive tags" className="flex flex-wrap gap-1.5 pt-1">
          {piece.styles.map((name) => (
            <li key={`style-${name}`}>
              <Link
                className="border-hairline bg-surface-subtle text-ink-secondary hover:border-ink hover:text-ink inline-flex min-h-8 items-center border px-3 text-xs transition-colors"
                search={{
                  style: facets.styles.find(({ label }) => label === name)
                    ?.value,
                }}
                to="/shop"
              >
                {name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
