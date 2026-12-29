import { ArrowRightIcon, CaretDownIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";
import { useSetAtom } from "jotai";
import { Fragment, useEffect, useState } from "react";
import type { ReactNode, RefObject } from "react";

import { cartOpenAtom } from "@/atoms/ui";
import { LocalTime } from "@/components/shop/local-time";
import { useAddToCart } from "@/hooks/use-add-to-cart";
import { cn } from "@/lib/utils";
import type { Facets } from "@/modules/ecommerce/catalogue/catalogue.function";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { CurrencySwitcher } from "@/modules/ecommerce/pricing/currency-switcher.component";
import { ShippingRates } from "@/modules/ecommerce/shipping/shipping-rates.component";
import type { ShippingRateView } from "@/modules/ecommerce/shipping/shipping-zones.server";

import { ConditionGauge } from "./condition-gauge";
import { Measurements } from "./measurements";

/** Every section starts open. Values without a section on this Piece are ignored. */
const OPEN_SECTIONS = [
  "measurements",
  "provenance",
  "specifications",
  "shipping",
];

function CartAction({
  piece,
  wide = false,
}: {
  piece: PieceView;
  wide?: boolean;
}) {
  const { addToCart, has } = useAddToCart();
  const openCart = useSetAtom(cartOpenAtom);
  const inCart = has(piece.id);

  return (
    <button
      className={cn(
        inCart ? "btn-secondary" : "btn-primary",
        "px-4 whitespace-nowrap sm:px-6",
        wide && "w-full"
      )}
      onClick={(event) => {
        if (inCart) {
          openCart(true);
        } else {
          addToCart(piece.id, piece.photos[0]?.url, event.currentTarget);
        }
      }}
      type="button"
    >
      <span>{inCart ? "In Cart · Open Cart" : "Add to Cart"}</span>
      {inCart ? (
        <ArrowRightIcon aria-hidden="true" className="size-3.5" />
      ) : null}
    </button>
  );
}

function PieceAction({
  piece,
  styleValue,
}: {
  piece: PieceView;
  styleValue?: string;
}) {
  if (piece.buyable) {
    return <CartAction piece={piece} wide />;
  }

  if (piece.state === "held" || piece.reserved) {
    return (
      <div className="border-accent/35 bg-accent-soft flex flex-col gap-2 border p-4">
        <p className="eyebrow text-accent flex items-center gap-2">
          <span aria-hidden="true" className="status-dot" />
          Held in Checkout
        </p>
        <p className="text-ink-secondary text-sm">
          Another Customer is currently checking out with this Piece. If their
          Hold expires, it returns to Available.
        </p>
      </div>
    );
  }

  if (piece.state === "scheduled" && piece.drop !== null) {
    return (
      <Link
        className="border-ink bg-ink text-surface-elevated group flex flex-col gap-1.5 border p-4 transition-opacity hover:opacity-90"
        params={{ slug: piece.drop.slug }}
        to="/drops/$slug"
      >
        <span className="eyebrow opacity-75">
          Scheduled · {piece.drop.name}
        </span>
        <span className="flex items-center justify-between gap-3 text-sm font-medium">
          <span>
            Releases <LocalTime iso={piece.drop.releaseAt} />
          </span>
          <ArrowRightIcon
            aria-hidden="true"
            className="size-4 transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </Link>
    );
  }

  return (
    <div className="border-hairline bg-surface-subtle flex flex-wrap items-center justify-between gap-4 border p-4">
      <div className="flex flex-col gap-0.5">
        <span className="eyebrow text-ink">{piece.stateLabel}</span>
        <span className="text-ink-muted text-xs">
          One of one — preserved in the Archive.
        </span>
      </div>
      <Link
        className="link-editorial eyebrow text-ink"
        search={{ style: styleValue }}
        to="/shop"
      >
        <span>Browse similar</span>
        <ArrowRightIcon aria-hidden="true" className="size-3.5" />
      </Link>
    </div>
  );
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="border-hairline flex flex-col gap-1 border-t pt-3">
      <dt className="eyebrow text-ink-muted">{label}</dt>
      <dd className="text-ink text-sm">{children}</dd>
    </div>
  );
}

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

/** Whether an element is off screen. False until measured, so nothing flashes on load. */
function useOffScreen(
  ref: RefObject<HTMLElement | null>,
  rootMargin?: string
): boolean {
  const [offScreen, setOffScreen] = useState(false);

  useEffect(() => {
    const element = ref.current;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setOffScreen(entry !== undefined && !entry.isIntersecting);
      },
      { rootMargin }
    );

    if (element !== null) {
      observer.observe(element);
    }

    return () => {
      observer.disconnect();
    };
  }, [ref, rootMargin]);

  return offScreen;
}

/**
 * On desktop, keeps the Cart action beside a gallery that runs longer than the specification. It
 * fills the empty rest of the column, so it leaves with the gallery and never covers anything.
 */
export function FollowingAction({
  piece,
  specRef,
}: {
  piece: PieceView;
  specRef: RefObject<HTMLDivElement | null>;
}) {
  // What the sticky header covers counts as gone
  const visible = useOffScreen(specRef, "-64px 0px 0px 0px");

  if (!piece.buyable) {
    return null;
  }

  return (
    <div className="following-action max-lg:hidden">
      <div
        aria-hidden={!visible}
        className={cn(
          "following-action-card border-hairline flex-col gap-4 border-y py-5 transition-opacity duration-200",
          !visible && "pointer-events-none opacity-0"
        )}
        inert={!visible}
      >
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-editorial text-title text-ink min-w-0 truncate">
            {piece.title}
          </p>
          <PiecePrice className="shrink-0 text-base" piece={piece} />
        </div>
        <CartAction piece={piece} wide />
      </div>
    </div>
  );
}

export function StickyMobileBar({
  piece,
  actionRef,
}: {
  piece: PieceView;
  actionRef: RefObject<HTMLDivElement | null>;
}) {
  const hidden = !useOffScreen(actionRef);

  if (!piece.buyable) {
    return null;
  }

  return (
    <div
      aria-hidden={hidden}
      className={cn(
        "sticky-mobile-bar border-hairline bg-surface-elevated/95 fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t py-3 backdrop-blur-md transition-transform duration-200 lg:hidden",
        hidden && "pointer-events-none translate-y-full opacity-0"
      )}
      inert={hidden}
    >
      <PiecePrice className="min-w-0 text-base" piece={piece} />
      <CartAction piece={piece} />
    </div>
  );
}
