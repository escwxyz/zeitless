/**
 * The storefront's one way to its data. Until the storefront is finalised it serves typed mock
 * data, in exactly the shapes the server functions return. Set `VITE_STOREFRONT_DATA=live` to
 * read the real catalogue. See DESIGN.md §15 for removing the mocks.
 */

import { pageNotFound } from "@/lib/not-found";
import {
  getCartPieces,
  getCatalogue,
  getDrop,
  getPiece,
} from "@/modules/ecommerce/catalogue/catalogue.function";
import type { CatalogueFilters } from "@/modules/ecommerce/catalogue/catalogue.schema";
import type {
  DropSummary,
  PieceView,
} from "@/modules/ecommerce/catalogue/piece-view";
import { startCheckout } from "@/modules/ecommerce/checkout/checkout.function";
import {
  cancelOrderByLink,
  getAccountOrders,
  getOrderByLink,
} from "@/modules/ecommerce/orders/orders.function";
import { getShippingQuote } from "@/modules/ecommerce/shipping/shipping.function";
import { remindMeOfDrop } from "@/modules/marketing/drop-reminders/drop-reminders.function";

import { getMockCurrency } from "./mock-currency.function";
import {
  mockAccountOrders,
  mockCart,
  mockCatalogue,
  mockDrop,
  mockOrderByLink,
  mockPiece,
  mockPricing,
  mockShippingQuote,
  mockShopStatus,
} from "./mock-storefront";

export const LIVE_DATA = import.meta.env.VITE_STOREFRONT_DATA === "live";

export type Catalogue = Awaited<ReturnType<typeof getCatalogue>>;

export type PieceResult = Awaited<ReturnType<typeof getPiece>>;

export type DropResult = Awaited<ReturnType<typeof getDrop>>;

export type CartResult = Awaited<ReturnType<typeof getCartPieces>>;

export type ShippingQuote = Awaited<ReturnType<typeof getShippingQuote>>;

export type OrderResult = Awaited<ReturnType<typeof getOrderByLink>>;

export type CheckoutResult = Awaited<ReturnType<typeof startCheckout>>;

export type CheckoutInput = Parameters<typeof startCheckout>[0]["data"];

/** What every storefront screen's chrome needs: the HUD, status line and filter palette. */
export interface ShopShell {
  piecesOnLine: number;
  nextDrop: DropSummary | null;
  currency: Catalogue["currency"];
  currencies: Catalogue["currencies"];
  facets: Catalogue["facets"];
  readAt: string;
}

const pricing = async () => mockPricing((await getMockCurrency()) ?? undefined);

/** The time the data was read, for countdowns that shouldn't trust the visitor's clock. */
const stamped = <T extends object>(data: T) => ({
  ...data,
  readAt: new Date().toISOString(),
});

export const storefront = {
  async catalogue(filters: CatalogueFilters): Promise<Catalogue> {
    return LIVE_DATA
      ? await getCatalogue({ data: filters })
      : mockCatalogue(filters, await pricing());
  },

  async piece(slug: string): Promise<PieceResult> {
    if (LIVE_DATA) {
      return await getPiece({ data: { slug } });
    }

    return mockPiece(slug, await pricing()) ?? pageNotFound();
  },

  /**
   * Up to six other Pieces on the Line in the Piece's first Style, and that Style's filter value
   * for linking back into the Line. The plain Line when the Piece has no Style.
   */
  async moreFromTheLine(piece: PieceView) {
    const { facets } = await storefront.catalogue({});

    const style = facets.styles.find(
      ({ label }) => label === piece.styles[0]
    )?.value;

    const { pieces } = await storefront.catalogue({ style });

    return {
      style,
      pieces: pieces
        .filter((other) => other.id !== piece.id && other.state !== "scheduled")
        .slice(0, 6),
    };
  },

  async drop(slug: string, page?: number) {
    if (LIVE_DATA) {
      return stamped(await getDrop({ data: { slug, page } }));
    }

    const found: DropResult | null = mockDrop(slug, page, await pricing());

    return found === null ? pageNotFound() : stamped(found);
  },

  async cart(ids: string[]): Promise<CartResult> {
    return LIVE_DATA
      ? await getCartPieces({ data: { ids } })
      : mockCart(ids, await pricing());
  },

  async shippingQuote(country: string): Promise<ShippingQuote> {
    return LIVE_DATA
      ? await getShippingQuote({ data: { country } })
      : mockShippingQuote(country, await pricing());
  },

  async shell(): Promise<ShopShell> {
    const { pagination, currency, currencies, facets } =
      await storefront.catalogue({});

    const readAt = new Date().toISOString();

    if (LIVE_DATA) {
      // The live catalogue has no query for the next Drop yet (DESIGN.md §15)
      return {
        piecesOnLine: pagination.totalPieces,
        nextDrop: null,
        currency,
        currencies,
        facets,
        readAt,
      };
    }

    return { ...mockShopStatus(), currency, currencies, facets, readAt };
  },

  async startCheckout(data: CheckoutInput): Promise<CheckoutResult> {
    if (LIVE_DATA) {
      return await startCheckout({ data });
    }

    // No payment with mock data: go straight to the outcome page
    return {
      kind: "started",
      checkoutId: "mock_checkout",
      url: "/checkout/complete",
    };
  },

  async remindMeOfDrop(email: string, drop: string): Promise<string | null> {
    return LIVE_DATA
      ? await remindMeOfDrop({ data: { email, drop, consent: true } })
      : null;
  },

  async orderByLink(token: string) {
    if (LIVE_DATA) {
      return stamped(await getOrderByLink({ data: { token } }));
    }

    const found: OrderResult | null = mockOrderByLink(token);

    return found === null ? pageNotFound() : stamped(found);
  },

  async cancelOrderByLink(token: string): Promise<string | null> {
    return LIVE_DATA
      ? await cancelOrderByLink({ data: { token } })
      : "Mock data: cancelling is switched off.";
  },

  async accountOrders() {
    return stamped({
      orders: LIVE_DATA ? await getAccountOrders() : mockAccountOrders(),
    });
  },
};
