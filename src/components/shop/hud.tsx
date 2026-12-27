import {
  ListIcon,
  MagnifyingGlassIcon,
  ShoppingBagIcon,
} from "@phosphor-icons/react";
import { getRouteApi, Link } from "@tanstack/react-router";
import { useSetAtom } from "jotai";

import { cartOpenAtom, filterOpenAtom, menuOpenAtom } from "@/atoms/ui";
import { useCart } from "@/hooks/use-cart";
import { cn } from "@/lib/utils";
import { CurrencySwitcher } from "@/modules/ecommerce/pricing/currency-switcher.component";

import { RollNumber } from "./motion/roll-number";
import { navLinkClass, PrimaryNav } from "./primary-nav";
import { Wordmark } from "./wordmark";

const layout = getRouteApi("/_frontend");

export function Hud() {
  const { currency, currencies, site } = layout.useLoaderData();
  const { currentUser } = layout.useRouteContext();
  const cart = useCart();
  const openCart = useSetAtom(cartOpenAtom);
  const openFilter = useSetAtom(filterOpenAtom);
  const openMenu = useSetAtom(menuOpenAtom);

  return (
    <header className="site-header">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-5 lg:gap-4 lg:px-10">
        <div className="flex min-w-0 items-center gap-6">
          <Link
            aria-label={`${site.name} Archive home`}
            className="inline-flex min-h-11 items-center sm:min-h-10"
            to="/"
          >
            <Wordmark name={site.name} />
          </Link>
        </div>

        <PrimaryNav />

        <div className="flex shrink-0 items-center gap-1 sm:gap-3 lg:gap-4">
          <button
            aria-label="Filter catalogue"
            className="eyebrow text-ink-secondary hover:text-ink inline-flex min-h-11 min-w-11 items-center justify-center gap-2 px-2 transition-colors sm:min-h-10 sm:min-w-10"
            onClick={() => {
              openFilter(true);
            }}
            type="button"
          >
            <MagnifyingGlassIcon aria-hidden="true" className="size-4" />
            <span className="hidden lg:inline">Filter</span>
            <kbd className="meta-mono border-hairline text-ink-muted hidden border px-1.5 py-0.5 text-xs lg:inline">
              /
            </kbd>
          </button>

          <CurrencySwitcher
            className="hidden md:inline-flex"
            currencies={currencies}
            currency={currency}
          />

          <Link
            className={cn(navLinkClass, "max-md:hidden")}
            preload={false}
            to="/account"
          >
            {currentUser === null ? "Sign In" : "Account"}
          </Link>

          <button
            aria-label={`Open Cart, ${cart.pieces.length} ${cart.pieces.length === 1 ? "Piece" : "Pieces"}`}
            className="eyebrow text-ink hover:text-ink-secondary inline-flex min-h-11 items-center gap-1.5 px-2 transition-colors sm:min-h-10 sm:gap-2"
            data-cart-target
            onClick={() => {
              openCart(true);
            }}
            type="button"
          >
            <ShoppingBagIcon aria-hidden="true" className="size-4 sm:hidden" />
            <span className="hidden sm:inline">Cart</span>
            <span className="meta-mono border-hairline-strong bg-surface-elevated text-ink inline-flex min-w-7 items-center justify-center border px-1.5 py-0.5">
              <RollNumber pad={2} value={cart.pieces.length} />
            </span>
          </button>

          <button
            aria-label="Open menu"
            className="text-ink inline-flex min-h-11 min-w-11 items-center justify-center md:hidden"
            onClick={() => {
              openMenu(true);
            }}
            type="button"
          >
            <ListIcon aria-hidden="true" className="size-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
