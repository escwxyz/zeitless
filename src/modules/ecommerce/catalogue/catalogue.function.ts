import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { catalogueFilters, dropSearch } from "./catalogue.schema";

export { catalogueFilters, dropSearch } from "./catalogue.schema";

export type { CatalogueFilters } from "./catalogue.schema";

/** What every page's chrome shows, and when it was read, for countdowns. */
export const getShell = createServerFn({ method: "GET" }).handler(async () => {
  const [
    { env },
    { visitorCatalogue },
    { shopPayload },
    { readSite },
    humanCheck,
    { readConsent },
    { visitorCountry },
    { chosenCurrency },
    { shippedCountries },
    { asVisitor },
    { analyticsProject },
    { readChatSettings },
    { holdsChat },
    { isSwitchedOn },
  ] = await Promise.all([
    import("cloudflare:workers"),
    import("./visitor-catalogue.server"),
    import("@/lib/payload.server"),
    import("@/modules/system/site/site.server"),
    import("@/modules/system/human-check/human-check.server"),
    import("@/modules/system/consent/consent.server"),
    import("@/modules/ecommerce/shipping/visitor-country.server"),
    import("@/modules/ecommerce/pricing/visitor-currency.server"),
    import("@/modules/ecommerce/shipping/shipping-zones.server"),
    import("@/lib/visitor.access"),
    import("@/modules/system/analytics/analytics.server"),
    import("@/modules/support/settings/chat-settings.server"),
    import("@/modules/support/conversations/chat-request.server"),
    import("@/modules/support/assistant/runtime.server"),
  ]);

  const [shell, site, chat, countries] = await Promise.all([
    visitorCatalogue().then(async (catalogue) => await catalogue.shell()),
    shopPayload().then(readSite),
    shopPayload().then(readChatSettings),
    shopPayload().then(
      async (payload) => await shippedCountries(payload, asVisitor)
    ),
  ]);

  const country = visitorCountry();
  const destination = countries.find(({ value }) => value === country);

  return {
    ...shell,
    // Otherwise it follows their country
    currencyChosen: chosenCurrency() === shell.currency,
    // Named here, as a browser may name a country differently from the server
    countries,
    // None for a visitor from a country the shop doesn't ship to, until they choose another
    destination:
      country === null || destination === undefined
        ? null
        : { country, name: destination.label },
    // The live shop's address in every environment, so a copy of the site never claims a page
    site: { ...site, url: env.SHOP_URL },
    consent: readConsent(),
    analyticsProject: analyticsProject(),
    chat: {
      enabled: chat.enabled,
      greeting: chat.greeting,
      hasAssistant: isSwitchedOn(chat),
      held: holdsChat(),
    },
    turnstileSiteKey: humanCheck.turnstileSiteKey(),
    readAt: new Date().toISOString(),
  };
});

export const getHome = createServerFn({ method: "GET" }).handler(async () => {
  const { visitorCatalogue } = await import("./visitor-catalogue.server");

  const catalogue = await visitorCatalogue();

  return await catalogue.home();
});

export const getCatalogue = createServerFn({ method: "GET" })
  .validator(catalogueFilters)
  .handler(async ({ data }) => {
    const { visitorCatalogue } = await import("./visitor-catalogue.server");

    const catalogue = await visitorCatalogue();

    return await catalogue.browse(data);
  });

export const getPiece = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string() }))
  .handler(async ({ data }) => {
    const { visitorCatalogue } = await import("./visitor-catalogue.server");

    const catalogue = await visitorCatalogue();

    return await catalogue.piece(data.slug);
  });

export const getDrop = createServerFn({ method: "GET" })
  .validator(dropSearch.extend({ slug: z.string() }))
  .handler(async ({ data }) => {
    const { visitorCatalogue } = await import("./visitor-catalogue.server");

    const catalogue = await visitorCatalogue();

    return {
      ...(await catalogue.drop(data.slug, data.page)),
      readAt: new Date().toISOString(),
    };
  });

/** The Brands, Categories and Styles Customers can filter by. */
export type Facets = Awaited<ReturnType<typeof getShell>>["facets"];

/** The Cart's Pieces, as the visitor sees them now. */
export const getCartPieces = createServerFn({ method: "GET" })
  .validator(z.object({ ids: z.array(z.string()).max(50) }))
  .handler(async ({ data: { ids } }) => {
    const { visitorCatalogue } = await import("./visitor-catalogue.server");

    const catalogue = await visitorCatalogue();

    return await catalogue.cart(ids);
  });

export type CartPieces = Awaited<ReturnType<typeof getCartPieces>>;

export const getBrand = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string() }))
  .handler(async ({ data }) => {
    const { shopPayload } = await import("@/lib/payload.server");
    const { readBrand } = await import("./brand.server");

    return await readBrand(await shopPayload(), data.slug);
  });
