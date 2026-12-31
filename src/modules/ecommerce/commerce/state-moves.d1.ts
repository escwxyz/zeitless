import type { CheckoutState } from "@/modules/ecommerce/checkout/checkout-state";
import type { OrderState } from "@/modules/ecommerce/orders/order-state";

/**
 * Compare-and-set moves between states, each in one transaction, so of two requests
 * racing for the same move exactly one wins. Payload's Local API reads before it writes, which
 * can't decide such a race. The tables and columns are Payload's, as its migrations create them.
 */
export interface StateMoves {
  holdPieces: (ids: readonly string[], checkoutId: string) => Promise<boolean>;
  discardHolds: (checkoutId: string) => Promise<void>;
  /** Only the most recent purchase may release a Sold Piece, including on retries. */
  returnSoldPieces: (
    orderId: string,
    ids: readonly string[],
    to: "available" | "retired"
  ) => Promise<number>;
  checkout: (
    id: string,
    from: readonly CheckoutState[],
    to: CheckoutState
  ) => Promise<boolean>;
  /**
   * Moves all of an ended Checkout's Pieces if it still owns them and records the Checkout
   * as released, in one transaction. Does nothing once it is released, so a repeat can't move a
   * Piece that another Checkout has held since. Returns whether this call released it.
   */
  releaseCheckout: (
    id: string,
    pieceIds: readonly string[],
    to: "available" | "sold"
  ) => Promise<boolean>;
  order: (
    id: string,
    from: readonly OrderState[],
    to: OrderState
  ) => Promise<boolean>;
  /** Cancels an Order in one of these states, unless one of its Shipments has been sent. */
  cancelOrder: (id: string, from: readonly OrderState[]) => Promise<boolean>;
  /**
   * Records a Shipment as sent if its Order is Confirmed and none of its Pieces is outside the
   * Order or in another sent Shipment, and ships the Order once every Piece is in a sent
   * Shipment, in one transaction. Returns whether this call sent it.
   */
  sendShipment: (shipmentId: string, orderId: string) => Promise<boolean>;
  /**
   * Records a sent Shipment as delivered, and delivers its Shipped Order once every Shipment has
   * arrived, in one transaction. Returns whether this call delivered it.
   */
  deliverShipment: (shipmentId: string) => Promise<boolean>;
  /**
   * Lets this Withdrawal refund its Order's Shipping Rate, if every Piece of the Order is back and
   * no other Withdrawal refunds it. Returns whether it does, also when asked again.
   */
  claimShippingRefund: (withdrawalId: string) => Promise<boolean>;
}

/** Whether a Piece of the Order in `orders` travels in a sent Shipment of that Order. */
const SHIPPED_LINE = `EXISTS (
  SELECT 1 FROM shipments_rels r JOIN shipments s ON s.id = r.parent_id
  WHERE s.order_id = orders.id AND s.sent_at IS NOT NULL
    AND r.path = 'pieces' AND r.pieces_id = l.piece_id
)`;

const placeholders = (count: number) =>
  Array.from({ length: count }, () => "?").join(", ");

/** How many rows a statement changed. */
async function changes(statement: D1PreparedStatement): Promise<number> {
  const { meta } = await statement.run();

  return meta.changes;
}

export function d1StateMoves(db: D1Database, now: () => Date): StateMoves {
  const stamp = () => now().toISOString();

  return {
    async holdPieces(ids, checkoutId) {
      const list = placeholders(ids.length);

      const moved = await changes(
        db
          .prepare(
            `UPDATE pieces SET state = 'held', held_by_checkout = ?, updated_at = ?
           WHERE id IN (${list}) AND state = 'available'
             AND EXISTS (SELECT 1 FROM checkouts WHERE id = ? AND state = 'active')
             AND (SELECT count(*) FROM pieces WHERE id IN (${list}) AND state = 'available') = ?`
          )
          .bind(checkoutId, stamp(), ...ids, checkoutId, ...ids, ids.length)
      );

      return moved > 0;
    },

    async discardHolds(checkoutId) {
      await db
        .prepare(
          `UPDATE pieces SET state = 'available', held_by_checkout = NULL, updated_at = ?
         WHERE state = 'held' AND held_by_checkout = ?`
        )
        .bind(stamp(), checkoutId)
        .run();
    },

    async returnSoldPieces(orderId, ids, to) {
      if (ids.length === 0) {
        return 0;
      }

      // Check ownership in the write itself. A completed Checkout can already
      // have marked the Piece Sold while settlement is still writing its Order.
      return await changes(
        db
          .prepare(
            `UPDATE pieces SET state = ?, updated_at = ?
             WHERE id IN (${placeholders(ids.length)}) AND state = 'sold'
               AND ? = (
                 SELECT o.id FROM orders_lines l JOIN orders o ON o.id = l._parent_id
                 WHERE l.piece_id = pieces.id
                 ORDER BY o.paid_at DESC, o.created_at DESC, o.rowid DESC LIMIT 1
               )
               AND NOT EXISTS (
                 SELECT 1 FROM checkouts_lines l JOIN checkouts c ON c.id = l._parent_id
                 WHERE l.piece_id = pieces.id AND c.state = 'completed'
                   AND NOT EXISTS (
                     SELECT 1 FROM orders o JOIN orders_lines ol ON ol._parent_id = o.id
                     WHERE o.checkout_id = c.id AND ol.piece_id = pieces.id
                   )
               )`
          )
          .bind(to, stamp(), ...ids, orderId)
      );
    },

    async checkout(id, from, to) {
      const moved = await changes(
        db
          .prepare(
            `UPDATE checkouts SET state = ?, updated_at = ?
             WHERE id = ? AND state IN (${placeholders(from.length)})`
          )
          .bind(to, stamp(), id, ...from)
      );

      return moved > 0;
    },

    async releaseCheckout(id, pieceIds, to) {
      const at = stamp();

      const terminal =
        to === "sold"
          ? "state = 'completed'"
          : "state IN ('abandoned', 'expired')";

      // Acquisition can stop before the atomic Piece move or after its rollback.
      // With no session and no owned Pieces an unpaid release only records progress.
      // changes() refers to the previous statement in this batch.
      const [release, , status] = await db.batch([
        db
          .prepare(
            `UPDATE checkouts SET released_at = ?, updated_at = ?
           WHERE id = ? AND ${terminal} AND released_at IS NULL AND release_blocked = 0
             AND (SELECT count(*) FROM checkouts_lines WHERE _parent_id = ?) = ?
             AND ((SELECT count(DISTINCT p.id) FROM checkouts_lines l
                  JOIN pieces p ON p.id = l.piece_id
                  WHERE l._parent_id = ? AND p.state = 'held' AND p.held_by_checkout = ?
                    AND p.id IN (${placeholders(pieceIds.length)})) = ?
               OR (state IN ('abandoned', 'expired') AND stripe_session_id IS NULL
                   AND NOT EXISTS (SELECT 1 FROM pieces WHERE held_by_checkout = checkouts.id)))`
          )
          .bind(
            at,
            at,
            id,
            id,
            pieceIds.length,
            id,
            id,
            ...pieceIds,
            pieceIds.length
          ),
        db
          .prepare(
            `UPDATE pieces SET state = ?, held_by_checkout = NULL, updated_at = ?
           WHERE changes() = 1 AND state = 'held' AND held_by_checkout = ?
             AND id IN (${placeholders(pieceIds.length)})`
          )
          .bind(to, at, id, ...pieceIds),
        db
          .prepare(
            "SELECT id FROM checkouts WHERE id = ? AND released_at IS NOT NULL"
          )
          .bind(id),
      ]);

      if (status.results.length === 0) {
        throw new Error("Cannot verify Checkout release ownership");
      }

      return release.meta.changes > 0;
    },

    async order(id, from, to) {
      const moved = await changes(
        db
          .prepare(
            `UPDATE orders SET state = ?, updated_at = ?
             WHERE id = ? AND state IN (${placeholders(from.length)})`
          )
          .bind(to, stamp(), id, ...from)
      );

      return moved > 0;
    },

    async cancelOrder(id, from) {
      const moved = await changes(
        db
          .prepare(
            `UPDATE orders SET state = 'cancelled', updated_at = ?
             WHERE id = ? AND state IN (${placeholders(from.length)})
               AND NOT EXISTS (
                 SELECT 1 FROM shipments WHERE order_id = orders.id AND sent_at IS NOT NULL
               )`
          )
          .bind(stamp(), id, ...from)
      );

      return moved > 0;
    },

    async sendShipment(shipmentId, orderId) {
      const at = stamp();

      const [sent] = await db.batch([
        db
          .prepare(
            `UPDATE shipments SET sent_at = ?, updated_at = ?
             WHERE id = ? AND order_id = ? AND sent_at IS NULL
               AND EXISTS (SELECT 1 FROM orders WHERE id = ? AND state = 'confirmed')
               AND EXISTS (SELECT 1 FROM shipments_rels WHERE parent_id = ? AND path = 'pieces')
               AND NOT EXISTS (
                 SELECT 1 FROM shipments_rels mine
                 WHERE mine.parent_id = ? AND mine.path = 'pieces' AND (
                   mine.pieces_id NOT IN (SELECT piece_id FROM orders_lines WHERE _parent_id = ?)
                   OR EXISTS (
                     SELECT 1 FROM shipments_rels r JOIN shipments s ON s.id = r.parent_id
                     WHERE s.order_id = ? AND s.id <> ? AND s.sent_at IS NOT NULL
                       AND r.path = 'pieces' AND r.pieces_id = mine.pieces_id
                   )
                 )
               )`
          )
          .bind(
            at,
            at,
            shipmentId,
            orderId,
            orderId,
            shipmentId,
            shipmentId,
            orderId,
            orderId,
            shipmentId
          ),
        db
          .prepare(
            `UPDATE orders SET state = 'shipped', updated_at = ?
             WHERE id = ? AND state = 'confirmed'
               AND NOT EXISTS (
                 SELECT 1 FROM orders_lines l
                 WHERE l._parent_id = orders.id AND NOT ${SHIPPED_LINE}
               )`
          )
          .bind(at, orderId),
      ]);

      return sent.meta.changes > 0;
    },

    async deliverShipment(shipmentId) {
      const at = stamp();

      const [delivered] = await db.batch([
        db
          .prepare(
            `UPDATE shipments SET delivered_at = ?, updated_at = ?
             WHERE id = ? AND sent_at IS NOT NULL AND delivered_at IS NULL`
          )
          .bind(at, at, shipmentId),
        db
          .prepare(
            `UPDATE orders SET state = 'delivered', updated_at = ?
             WHERE id = (SELECT order_id FROM shipments WHERE id = ?) AND state = 'shipped'
               AND NOT EXISTS (
                 SELECT 1 FROM shipments s
                 WHERE s.order_id = orders.id AND s.sent_at IS NOT NULL AND s.delivered_at IS NULL
               )`
          )
          .bind(at, shipmentId),
      ]);

      return delivered.meta.changes > 0;
    },

    async claimShippingRefund(withdrawalId) {
      // Each Withdrawal is saved as received before it asks, so of several settled at the same
      // time the last one saved sees them all, and only the first to ask gets it
      const claimed = await changes(
        db
          .prepare(
            `UPDATE withdrawals SET refunds_shipping = 1
             WHERE id = ?
               AND NOT EXISTS (
                 SELECT 1 FROM withdrawals w
                 WHERE w.order_id = withdrawals.order_id AND w.id <> withdrawals.id
                   AND w.refunds_shipping = 1
               )
               AND NOT EXISTS (
                 SELECT 1 FROM orders_lines l
                 WHERE l._parent_id = withdrawals.order_id AND NOT EXISTS (
                   SELECT 1 FROM withdrawals_pieces p JOIN withdrawals w ON w.id = p._parent_id
                   WHERE w.order_id = l._parent_id AND w.received_at IS NOT NULL
                     AND p.piece_id = l.piece_id
                 )
               )`
          )
          .bind(withdrawalId)
      );

      return claimed > 0;
    },
  };
}
