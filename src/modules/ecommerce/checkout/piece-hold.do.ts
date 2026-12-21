import { DurableObject } from "cloudflare:workers";

import { MINUTE_MS } from "@/lib/clock";
import {
  commerceDependencies,
  getCommerce,
} from "@/modules/ecommerce/commerce/runtime.server";

interface HoldRecord {
  checkoutId: string;
  expiresAt: number;
}

const HOLD = "hold";

// An alarm that couldn't expire its Checkout fires again after this long
const RETRY_MS = MINUTE_MS;

/**
 * One per Piece. Places, times and releases the Piece's Hold. Its methods only touch its own
 * storage, so the runtime runs them one at a time: of any number of simultaneous Checkouts for
 * the Piece, exactly one gets the Hold.
 */
export class PieceHold extends DurableObject<Env> {
  async place(checkoutId: string, expiresAt: number): Promise<boolean> {
    const current = await this.ctx.storage.get<HoldRecord>(HOLD);

    if (current !== undefined && current.checkoutId !== checkoutId) {
      return false;
    }

    await this.ctx.storage.put<HoldRecord>(HOLD, { checkoutId, expiresAt });
    await this.ctx.storage.setAlarm(expiresAt);

    return true;
  }

  async release(checkoutId: string): Promise<void> {
    const current = await this.ctx.storage.get<HoldRecord>(HOLD);

    if (current?.checkoutId === checkoutId) {
      await this.ctx.storage.delete(HOLD);
      await this.ctx.storage.deleteAlarm();
    }
  }

  /** The Hold ran out: its Checkout expires, which releases every Piece it holds. */
  override async alarm(): Promise<void> {
    const { clock } = await commerceDependencies();
    const current = await this.ctx.storage.get<HoldRecord>(HOLD);

    if (current === undefined) {
      return;
    }

    if (clock.now().getTime() < current.expiresAt) {
      await this.ctx.storage.setAlarm(current.expiresAt);

      return;
    }

    const commerce = await getCommerce();

    try {
      await commerce.expireCheckout(current.checkoutId);
    } catch (error) {
      // Stripe or Checkout may have yielded long enough for a replacement Hold to start.
      const latest = await this.ctx.storage.get<HoldRecord>(HOLD);

      if (
        latest?.checkoutId === current.checkoutId &&
        latest.expiresAt === current.expiresAt
      ) {
        await this.ctx.storage.setAlarm(clock.now().getTime() + RETRY_MS);
      }

      throw error;
    }
    // Only Checkout releases the Hold. Pending payments still need it after this alarm.
  }
}
