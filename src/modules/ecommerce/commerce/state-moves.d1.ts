import type { PieceState } from "@/modules/ecommerce/catalogue/piece-state";
import type { CheckoutState } from "@/modules/ecommerce/checkout/checkout-state";
import type { OrderState } from "@/modules/ecommerce/orders/order-state";

/**
 * Compare-and-set moves between states, each one a single SQL statement, so of two requests
 * racing for the same move exactly one wins. Payload's Local API reads before it writes, which
 * can't decide such a race. The tables and columns are Payload's, as its migrations create them.
 */
export interface StateMoves {
  /** Moves every Piece, or none if any of them is not in `from`. */
  pieces: (
    ids: readonly string[],
    from: PieceState,
    to: PieceState
  ) => Promise<boolean>;
  /** Moves each Piece that is in `from`, and returns how many moved. */
  eachPiece: (
    ids: readonly string[],
    from: PieceState,
    to: PieceState
  ) => Promise<number>;
  checkout: (
    id: string,
    from: readonly CheckoutState[],
    to: CheckoutState
  ) => Promise<boolean>;
  order: (
    id: string,
    from: readonly OrderState[],
    to: OrderState
  ) => Promise<boolean>;
}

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
    async pieces(ids, from, to) {
      if (ids.length === 0) {
        return true;
      }

      const list = placeholders(ids.length);

      const moved = await changes(
        db
          .prepare(
            `UPDATE pieces SET state = ?, updated_at = ?
             WHERE id IN (${list}) AND state = ?
               AND (SELECT count(*) FROM pieces WHERE id IN (${list}) AND state = ?) = ?`
          )
          .bind(to, stamp(), ...ids, from, ...ids, from, ids.length)
      );

      return moved > 0;
    },

    async eachPiece(ids, from, to) {
      if (ids.length === 0) {
        return 0;
      }

      return await changes(
        db
          .prepare(
            `UPDATE pieces SET state = ?, updated_at = ?
             WHERE id IN (${placeholders(ids.length)}) AND state = ?`
          )
          .bind(to, stamp(), ...ids, from)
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
  };
}
