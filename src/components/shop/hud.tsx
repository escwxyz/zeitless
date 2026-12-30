import {
  GlobeSimpleIcon,
  ListIcon,
  MagnifyingGlassIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { getRouteApi, Link } from "@tanstack/react-router";
import { useSetAtom } from "jotai";

import {
  cartOpenAtom,
  destinationOpenAtom,
  menuOpenAtom,
  searchOpenAtom,
} from "@/atoms/ui";
import { useCart } from "@/hooks/use-cart";
import { cn } from "@/lib/utils";

import { CartIcon } from "./cart-icon";
import { PrimaryNav } from "./primary-nav";
import { Wordmark } from "./wordmark";

const layout = getRouteApi("/_frontend");

const iconButtonClass =
  "text-ink hover:text-ink-secondary inline-flex size-11 shrink-0 items-center justify-center transition-colors";

export function Hud() {
  const { currency, destination, site } = layout.useLoaderData();
  const { currentUser } = layout.useRouteContext();
  const cart = useCart();
  const openCart = useSetAtom(cartOpenAtom);
  const openSearch = useSetAtom(searchOpenAtom);
  const openDestination = useSetAtom(destinationOpenAtom);
  const openMenu = useSetAtom(menuOpenAtom);

  return (
    <header className="site-header">
      {/* Equal outer columns keep the wordmark centered whatever stands beside it */}
      <div className="mx-auto grid h-full max-w-[1440px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-4 sm:px-5 lg:px-10">
        <div className="flex items-center">
          <button
            aria-label="Open menu"
            className={cn(iconButtonClass, "-ml-2.5 xl:hidden")}
            onClick={() => {
              openMenu(true);
            }}
            type="button"
          >
            <ListIcon aria-hidden="true" className="size-6" weight="light" />
          </button>
          <PrimaryNav />
        </div>

        <Link
          aria-label={`${site.name} Archive home`}
          className="inline-flex min-h-11 items-center"
          to="/"
        >
          <Wordmark name={site.name} tagline={false} />
        </Link>

        <div className="-mr-2.5 flex items-center justify-end">
          <button
            aria-keyshortcuts="/ Meta+K Control+K"
            aria-label="Search"
            className={iconButtonClass}
            onClick={() => {
              openSearch(true);
            }}
            type="button"
          >
            <MagnifyingGlassIcon
              aria-hidden="true"
              className="size-6"
              weight="light"
            />
          </button>

          <button
            aria-label={`Destination and currency: ${destination === null ? "" : `${destination.name}, `}${currency}`}
            className={cn(iconButtonClass, "max-md:hidden")}
            onClick={() => {
              openDestination(true);
            }}
            type="button"
          >
            <GlobeSimpleIcon
              aria-hidden="true"
              className="size-6"
              weight="light"
            />
          </button>

          <Link
            aria-label={currentUser === null ? "Sign In" : "Account"}
            className={cn(iconButtonClass, "max-md:hidden")}
            preload={false}
            to="/account"
          >
            <UserIcon aria-hidden="true" className="size-6" weight="light" />
          </Link>

          <button
            aria-label={`Open Cart, ${cart.pieces.length} ${cart.pieces.length === 1 ? "Piece" : "Pieces"}`}
            className={iconButtonClass}
            data-cart-target
            onClick={() => {
              openCart(true);
            }}
            type="button"
          >
            <CartIcon count={cart.pieces.length} />
          </button>
        </div>
      </div>
    </header>
  );
}
