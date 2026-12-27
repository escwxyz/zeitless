import { ArrowUpRightIcon } from "@phosphor-icons/react";
import { getRouteApi, Link } from "@tanstack/react-router";

import { useServerNow } from "@/hooks/use-now";
import { CurrencySwitcher } from "@/modules/ecommerce/pricing/currency-switcher.component";
import { NewsSignUp } from "@/modules/marketing/subscribers/news-sign-up.component";

import { shortCountdown, timeLeft } from "./countdown";
import { Wordmark } from "./wordmark";

const layout = getRouteApi("/_frontend");

export function SiteFooter() {
  const { piecesOnLine, nextDrop, currency, currencies, readAt, site } =
    layout.useLoaderData();

  const now = useServerNow(readAt, 60_000);
  const releaseAtMs = nextDrop === null ? null : Date.parse(nextDrop.releaseAt);
  const left = releaseAtMs === null ? null : timeLeft(releaseAtMs, now);

  return (
    <footer className="border-hairline bg-surface-subtle/50 mt-16 border-t md:mt-24">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-10 px-4 py-12 sm:px-5 md:gap-12 md:px-10 md:py-16">
        <NewsSignUp
          hasPrivacyPolicy={site.legalPages.some(
            ({ slug }) => slug === "privacy-policy"
          )}
        />

        <div className="grid gap-10 md:grid-cols-12">
          <div className="flex flex-col gap-4 md:col-span-5">
            <Wordmark name={site.name} />
            <p className="text-ink-secondary max-w-sm text-sm text-pretty">
              {site.footerText}
            </p>
            <p className="meta-mono text-ink-muted">
              {String(piecesOnLine).padStart(3, "0")} Pieces currently available
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div className="flex flex-col gap-3">
              <h2 className="eyebrow text-ink-muted">Catalogue</h2>
              <ul className="flex flex-col gap-2 text-sm">
                <li>
                  <Link
                    className="link-editorial text-ink-secondary hover:text-ink"
                    to="/"
                  >
                    Available Pieces
                  </Link>
                </li>
                <li>
                  <Link
                    className="link-editorial text-ink-secondary hover:text-ink"
                    to="/archive"
                  >
                    Sold &amp; Retired Archive
                  </Link>
                </li>
                <li>
                  <Link
                    className="link-editorial text-ink-secondary hover:text-ink"
                    to="/journal"
                  >
                    Journal
                  </Link>
                </li>
                {nextDrop === null ? null : (
                  <li>
                    <Link
                      className="link-editorial text-ink-secondary hover:text-ink"
                      params={{ slug: nextDrop.slug }}
                      to="/drops/$slug"
                    >
                      <span>{nextDrop.name}</span>
                      <ArrowUpRightIcon aria-hidden="true" className="size-3" />
                    </Link>
                  </li>
                )}
              </ul>
            </div>

            <div className="flex flex-col gap-3">
              <h2 className="eyebrow text-ink-muted">Customer</h2>
              <ul className="flex flex-col gap-2 text-sm">
                <li>
                  <Link
                    className="link-editorial text-ink-secondary hover:text-ink"
                    preload={false}
                    to="/account"
                  >
                    Account &amp; Orders
                  </Link>
                </li>
                <li>
                  <Link
                    className="link-editorial text-ink-secondary hover:text-ink"
                    to="/cart"
                  >
                    Cart &amp; Checkout
                  </Link>
                </li>
                {site.contactEmail === null ? null : (
                  <li>
                    <a
                      className="link-editorial text-ink-secondary hover:text-ink break-all"
                      href={`mailto:${site.contactEmail}`}
                    >
                      {site.contactEmail}
                    </a>
                  </li>
                )}
              </ul>
            </div>

            <div className="col-span-2 flex flex-col gap-3 sm:col-span-1">
              <h2 className="eyebrow text-ink-muted">Currency</h2>
              <div className="self-start">
                <CurrencySwitcher currencies={currencies} currency={currency} />
              </div>
              {releaseAtMs !== null && left !== null && left.total > 0 ? (
                <p className="meta-mono text-ink-muted mt-2">
                  Next Drop {shortCountdown(releaseAtMs, now)}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        {site.legalPages.length === 0 ? null : (
          <nav aria-label="Legal">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {site.legalPages.map(({ slug, title }) => (
                <li key={slug}>
                  <Link
                    className="link-editorial text-ink-secondary hover:text-ink"
                    params={{ page: slug }}
                    to="/legal/$page"
                  >
                    {title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="border-hairline text-ink-muted flex flex-wrap items-center justify-between gap-4 border-t pt-6 text-xs">
          <p>
            All prices are final (German{" "}
            <span lang="de">Differenzbesteuerung</span>). Import duties outside
            the EU are settled on delivery.
          </p>
          <p className="meta-mono uppercase">{site.name} Archive · Germany</p>
        </div>
      </div>
    </footer>
  );
}
