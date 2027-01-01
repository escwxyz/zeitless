import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import type { Money } from "@/modules/ecommerce/pricing/money";

export type SignInMethod = "email" | "google";

/** An amount in whole units of its currency, which PostHog can add up as revenue. */
const majorUnits = ({ amount }: Money) => amount / 100;

/** What events say about a Piece. */
export const pieceProperties = (piece: PieceView) => ({
  piece_id: piece.id,
  piece_slug: piece.slug,
  piece_title: piece.title,
  piece_brands: piece.brands,
  piece_category: piece.category,
  piece_condition: piece.condition,
  piece_state: piece.state,
  piece_price: piece.price === null ? null : majorUnits(piece.price),
  currency: piece.price?.currency ?? null,
});

type PieceProperties = ReturnType<typeof pieceProperties>;

/** What events say about a Checkout or an Order. */
export const totalProperties = (total: Money, pieces: number) => ({
  piece_count: pieces,
  order_total: majorUnits(total),
  currency: total.currency,
});

type TotalProperties = ReturnType<typeof totalProperties>;

/**
 * Every event the shop sends by itself, with its properties. Names follow PostHog's
 * `category:object_action`, in the present tense. They never hold an email address, a name or
 * what someone wrote in the chat.
 */
export interface AnalyticsEvents {
  "catalogue:piece_view": PieceProperties;
  "cart:piece_add": PieceProperties;
  "cart:piece_remove": PieceProperties;
  /** Off to Stripe's page, with the Pieces held */
  "checkout:payment_start": TotalProperties & { shipping_country: string };
  "checkout:payment_start_fail": {
    fail_reason: "drop-limit" | "error" | "unavailable";
  };
  "checkout:payment_cancel": Record<string, never>;
  /** Only seen when the Customer returns from Stripe: for exact sales, ask the database */
  "checkout:order_create": TotalProperties;
  "search:query_submit": {
    search_query: string;
    piece_count: number;
    brand_count: number;
    article_count: number;
    has_results: boolean;
  };
  "search:result_click": {
    search_query: string;
    result_type: "article" | "brand" | "category" | "piece";
    result_slug: string;
  };
  "chat:conversation_start": { has_assistant: boolean };
  /** Every message after the first, which starts the Conversation */
  "chat:message_send": { conversation_status: string | null };
  "chat:staff_request": Record<string, never>;
  "account:sign_in": { sign_in_method: SignInMethod; is_new_account: boolean };
  /** Not a Subscriber yet: they still have to confirm by email */
  "newsletter:sign_up_submit": Record<string, never>;
  "newsletter:sign_up_confirm": Record<string, never>;
  "drop:reminder_create": { drop_id: string };
}
