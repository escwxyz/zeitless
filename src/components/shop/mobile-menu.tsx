import { XIcon } from "@phosphor-icons/react";
import { getRouteApi, Link } from "@tanstack/react-router";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ui-sdk/react/drawer";
import { useAtom, useSetAtom } from "jotai";

import { destinationOpenAtom, menuOpenAtom } from "@/atoms/ui";

import { CategoryLink, CategoryList } from "./category-list";
import { Wordmark } from "./wordmark";

const layout = getRouteApi("/_frontend");

export function MobileMenu() {
  const [open, setOpen] = useAtom(menuOpenAtom);

  const openDestination = useSetAtom(destinationOpenAtom);

  const { currency, destination, facets, nextDrop, piecesOnLine, site } =
    layout.useLoaderData();

  const { currentUser } = layout.useRouteContext();

  const close = () => {
    setOpen(false);
  };

  return (
    <Drawer onOpenChange={setOpen} open={open} side="left">
      <DrawerBackdrop />
      <DrawerContent className="flex h-dvh w-full max-w-[340px] flex-col border-r shadow-2xl">
        <div className="border-hairline flex items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <DrawerTitle className="sr-only">Navigation menu</DrawerTitle>
          <DrawerDescription className="sr-only">
            Browse {site.name} Archive pages and choose your destination and
            currency.
          </DrawerDescription>
          <Wordmark name={site.name} />
          <DrawerClose
            aria-label="Close menu"
            className="text-ink-secondary hover:text-ink inline-flex size-11 items-center justify-center"
          >
            <XIcon aria-hidden="true" className="size-4" />
          </DrawerClose>
        </div>

        <nav
          aria-label="Mobile"
          className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-5 py-6 sm:px-6 sm:py-8"
        >
          <Link
            className="font-editorial text-headline text-ink hover:text-ink-secondary py-2 transition-colors"
            onClick={close}
            to="/shop"
          >
            Catalogue
          </Link>
          <CategoryList
            categories={facets.categories}
            className="border-hairline mb-3 border-l pl-4"
            renderLink={(category) => (
              <CategoryLink
                category={category}
                className="text-ink-secondary hover:text-ink data-[status=active]:text-ink flex min-h-10 items-center text-base transition-colors data-[status=active]:font-medium"
                onClick={close}
              />
            )}
          />
          <Link
            className="font-editorial text-headline text-ink hover:text-ink-secondary py-2 transition-colors"
            onClick={close}
            to="/brands"
          >
            Brands
          </Link>
          {nextDrop === null ? null : (
            <Link
              className="font-editorial text-headline text-ink hover:text-ink-secondary flex items-center gap-3 py-2 transition-colors"
              onClick={close}
              params={{ slug: nextDrop.slug }}
              to="/drops/$slug"
            >
              <span>{nextDrop.name}</span>
              <span aria-hidden="true" className="status-dot" />
            </Link>
          )}
          <Link
            className="font-editorial text-headline text-ink hover:text-ink-secondary py-2 transition-colors"
            onClick={close}
            to="/archive"
          >
            Archive
          </Link>
          <Link
            className="font-editorial text-headline text-ink hover:text-ink-secondary py-2 transition-colors"
            onClick={close}
            to="/journal"
          >
            Journal
          </Link>
          <Link
            className="font-editorial text-headline text-ink hover:text-ink-secondary py-2 transition-colors"
            onClick={close}
            preload={false}
            to="/account"
          >
            {currentUser === null ? "Sign In" : "Account"}
          </Link>
        </nav>

        <div className="safe-pb-5 border-hairline flex flex-col gap-4 border-t px-5 pt-5 sm:px-6">
          <button
            className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-left"
            onClick={() => {
              close();
              openDestination(true);
            }}
            type="button"
          >
            <span className="eyebrow text-ink-muted">Ship to</span>
            <span className="text-ink text-sm underline underline-offset-4">
              {destination === null ? "Choose a country" : destination.name} ·{" "}
              {currency}
            </span>
          </button>
          <p className="meta-mono text-ink-muted">
            {String(piecesOnLine).padStart(3, "0")} Pieces currently available
          </p>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
