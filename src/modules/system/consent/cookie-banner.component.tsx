import { getRouteApi, Link } from "@tanstack/react-router";
import { Button } from "@ui-sdk/react/button";
import { useSetAtom } from "jotai";

import { cookieSettingsOpenAtom } from "@/atoms/ui";

import { ACCEPT_ALL, REFUSE_ALL } from "./consent";
import type { Consent } from "./consent";
import { useConsent, useSaveConsent } from "./use-consent";

const layout = getRouteApi("/_frontend");

/** Asks for the visitor's cookie choice without blocking the page, until they have made one. */
export function CookieBanner() {
  const { site } = layout.useLoaderData();
  const { asked } = useConsent();
  const { failed, pending, save } = useSaveConsent();
  const openSettings = useSetAtom(cookieSettingsOpenAtom);

  if (asked) {
    return null;
  }

  async function choose(consent: Consent) {
    if (await save(consent)) {
      // The pressed button is gone, so keyboard users continue from the top of the page
      document
        .querySelector<HTMLElement>("#storefront-top")
        ?.focus({ preventScroll: true });
    }
  }

  return (
    <section
      aria-labelledby="cookie-banner-title"
      className="border-hairline-strong bg-surface-elevated safe-pb-5 fixed inset-x-0 bottom-0 z-50 flex flex-col gap-4 border-t px-5 pt-5 sm:right-auto sm:bottom-5 sm:left-5 sm:w-full sm:max-w-md sm:border"
    >
      <div className="flex flex-col gap-2">
        <h2 className="font-editorial text-title" id="cookie-banner-title">
          Cookies
        </h2>
        <p className="text-ink-secondary text-sm text-pretty">
          Some cookies keep the shop working. With your permission, we also use
          them to remember your preferences, see how the shop is used and
          measure our marketing. You can change your mind at any time under
          Cookie settings in the footer.
          {site.legalPages.some(({ slug }) => slug === "privacy-policy") ? (
            <>
              {" "}
              <Link
                className="article-link"
                params={{ page: "privacy-policy" }}
                to="/legal/$page"
              >
                Privacy Policy
              </Link>
            </>
          ) : null}
        </p>
      </div>
      {failed ? (
        <p className="text-accent text-sm" role="alert">
          We couldn&apos;t save your choice. Try again in a moment.
        </p>
      ) : null}
      {/* Refusing has to be as easy as accepting: same size, same place, one press */}
      <div className="grid grid-cols-2 gap-2">
        <Button
          className="btn-secondary px-3"
          disabled={pending}
          onClick={() => {
            void choose(REFUSE_ALL);
          }}
        >
          Reject all
        </Button>
        <Button
          className="btn-primary px-3"
          disabled={pending}
          onClick={() => {
            void choose(ACCEPT_ALL);
          }}
        >
          Accept all
        </Button>
        <Button
          className="btn-secondary btn-sm col-span-2"
          disabled={pending}
          onClick={() => {
            openSettings(true);
          }}
        >
          Choose cookies
        </Button>
      </div>
    </section>
  );
}
