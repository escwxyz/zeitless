import { ArrowUpRightIcon } from "@phosphor-icons/react";
import { getRouteApi, Link } from "@tanstack/react-router";
import { Button } from "@ui-sdk/react/button";
import { useSetAtom } from "jotai";
import { useRef, useState } from "react";

import { cookieSettingsOpenAtom } from "@/atoms/ui";
import { cn } from "@/lib/utils";
import { NewsSignUp } from "@/modules/marketing/subscribers/news-sign-up.component";

import { Hourglass } from "./hourglass";
import { ArchivalCanvas } from "./shaders/archival-canvas";
import { SocialLinks } from "./social-links";

const layout = getRouteApi("/_frontend");

const footerLink =
  "link-editorial text-ink-secondary hover:text-ink max-w-full";

function BackToTop() {
  const [flipped, setFlipped] = useState(false);

  return (
    <button
      className="eyebrow hover:text-ink-secondary mx-auto flex cursor-pointer flex-col items-center gap-3 p-3"
      onClick={() => {
        setFlipped((previous) => !previous);
        document
          .querySelector<HTMLElement>("#storefront-top")
          ?.focus({ preventScroll: true });
        window.scrollTo({ top: 0 });
      }}
      type="button"
    >
      <Hourglass
        className={cn(
          "size-10 motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-in-out",
          flipped && "rotate-180"
        )}
      />
      Back to top
    </button>
  );
}

export function SiteFooter() {
  const wordmark = useRef<SVGSVGElement>(null);
  const { piecesOnLine, nextDrop, site } = layout.useLoaderData();
  const openCookieSettings = useSetAtom(cookieSettingsOpenAtom);

  return (
    <footer className="mt-16 md:mt-24">
      <div className="home-spread">
        <div className="border-hairline grid grid-cols-2 gap-x-6 gap-y-10 border-t pt-10 md:grid-cols-12 md:pt-16">
          <div className="col-span-2 md:col-span-6 lg:col-span-5">
            <NewsSignUp
              hasPrivacyPolicy={site.legalPages.some(
                ({ slug }) => slug === "privacy-policy"
              )}
              siteName={site.name}
            />
            <SocialLinks />
          </div>

          <nav aria-label="Catalogue" className="md:col-span-3 lg:col-start-7">
            <h2 className="eyebrow text-ink-muted mb-3">Catalogue</h2>
            <ul className="flex flex-col gap-2 text-sm">
              <li>
                <Link className={footerLink} to="/shop">
                  {piecesOnLine} {piecesOnLine === 1 ? "Piece" : "Pieces"}{" "}
                  available
                </Link>
              </li>
              <li>
                <Link className={footerLink} to="/archive">
                  Sold &amp; Retired Archive
                </Link>
              </li>
              <li>
                <Link className={footerLink} to="/journal">
                  Journal
                </Link>
              </li>
              {nextDrop === null ? null : (
                <li>
                  <Link
                    className={footerLink}
                    params={{ slug: nextDrop.slug }}
                    to="/drops/$slug"
                  >
                    <span className="min-w-0">{nextDrop.name}</span>
                    <ArrowUpRightIcon
                      aria-hidden="true"
                      className="size-3 shrink-0"
                    />
                  </Link>
                </li>
              )}
            </ul>
          </nav>

          <nav aria-label="Customer care" className="md:col-span-3">
            <h2 className="eyebrow text-ink-muted mb-3">Customer care</h2>
            <ul className="flex flex-col gap-2 text-sm">
              <li>
                <Link className={footerLink} preload={false} to="/account">
                  Account &amp; Orders
                </Link>
              </li>
              <li>
                <Link className={footerLink} to="/cart">
                  Cart &amp; Checkout
                </Link>
              </li>
              {site.contactEmail === null ? null : (
                <li>
                  <a
                    className={cn(footerLink, "break-all")}
                    href={`mailto:${site.contactEmail}`}
                  >
                    {site.contactEmail}
                  </a>
                </li>
              )}
            </ul>
            {/* The law wants this on every page, prominent and apart from the Legal Pages */}
            <Link className="btn-secondary btn-sm mt-5 py-2" to="/withdraw">
              Withdraw from contract
            </Link>
          </nav>
        </div>
      </div>
      <div className="relative isolate mt-8 md:mt-12">
        <ArchivalCanvas key={site.name} variant="footer" wordmark={wordmark} />
        <div className="home-spread relative pb-20">
          <div className="mb-9 md:mb-14">
            <BackToTop />
          </div>

          <svg
            aria-hidden="true"
            className="footer-wordmark w-full fill-current font-sans font-semibold"
            ref={wordmark}
            viewBox="0 0 1200 160"
          >
            <text
              className="tracking-widest"
              fontSize="200"
              lengthAdjust="spacingAndGlyphs"
              textLength="1190"
              x="5"
              y="148"
            >
              {site.name.toUpperCase()}
            </text>
          </svg>

          <div className="text-ink-secondary mt-6 flex flex-col gap-5 text-xs md:mt-10 lg:flex-row lg:items-end lg:justify-between">
            <p className="max-w-md leading-relaxed text-pretty">
              {site.footerText}
            </p>
            <nav aria-label="Legal" className="self-end text-sm">
              <ul className="grid grid-cols-2 gap-x-3 text-right sm:flex sm:flex-wrap sm:justify-end sm:gap-x-6">
                {site.legalPages.map(({ slug, title }) => (
                  <li key={slug}>
                    <Link
                      className={cn(footerLink, "fine:min-h-6 min-h-11")}
                      params={{ page: slug }}
                      to="/legal/$page"
                    >
                      {title}
                    </Link>
                  </li>
                ))}
                <li>
                  <Button
                    className={cn(
                      footerLink,
                      "fine:min-h-6 min-h-11 cursor-pointer"
                    )}
                    onClick={() => {
                      openCookieSettings(true);
                    }}
                  >
                    Cookie settings
                  </Button>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
}
