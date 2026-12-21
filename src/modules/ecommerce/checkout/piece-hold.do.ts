import { DurableObject } from "cloudflare:workers";

import { getCommerce } from "@/modules/ecommerce/commerce/runtime.server";

interface HoldRecord {
  checkoutId: string;
  expiresAt: number;
}

const HOLD = "hold";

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
    const current = await this.ctx.storage.get<HoldRecord>(HOLD);

    if (current === undefined) {
      return;
    }

    const commerce = await getCommerce();
    await commerce.expireCheckout(current.checkoutId);
    // Only Checkout releases the Hold. Pending payments still need it after this alarm.
  }
}
