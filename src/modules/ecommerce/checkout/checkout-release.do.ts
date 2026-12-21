import { DurableObject } from "cloudflare:workers";

import { MINUTE_MS } from "@/lib/clock";
import { linePieces } from "@/modules/ecommerce/catalogue/pieces.server";
import { commerceDependencies } from "@/modules/ecommerce/commerce/runtime.server";

import { isReleased, releaseHolds } from "./checkout-ending.server";
import { findCheckout } from "./checkouts.server";

interface Pending {
  id: string;
  attempts: number;
}

const PENDING = "pending";

type ReleaseResult = "released" | "unchanged" | "blocked" | "interrupted";

async function finish(id: string): Promise<ReleaseResult> {
  const { payload, holds, moves } = await commerceDependencies();
  const checkout = await findCheckout(payload, id);

  if (checkout?.releaseBlocked === true) {
    return "blocked";
  }

  if (!checkout || checkout.state === "active") {
    throw new Error("Checkout has not ended");
  }

  if (isReleased(checkout)) {
    return "unchanged";
  }

  const pieceIds = linePieces(checkout.lines);
  await releaseHolds(holds, pieceIds, id);

  // D1 returns false only when it verifies a prior commit.
  const moved = await moves.releaseCheckout(
    id,
    pieceIds,
    checkout.state === "completed" ? "sold" : "available"
  );

  return moved ? "released" : "unchanged";
}

/** One writer per Checkout. The alarm survives the last Piece Hold. */
export class CheckoutRelease extends DurableObject<Env> {
  private tail: Promise<ReleaseResult> = Promise.resolve("unchanged");

  async release(): Promise<ReleaseResult> {
    return await this.enqueue(this.ctx.id.name);
  }

  override async alarm(): Promise<void> {
    const result = await this.enqueue();

    // Let the platform retry if even scheduling failed.
    if (
      result === "interrupted" &&
      (await this.ctx.storage.getAlarm()) === null
    ) {
      throw new Error("Could not schedule Checkout release recovery");
    }
  }

  // Serialize RPCs and alarms without blocking the object's input gate across D1 and Hold RPCs.
  private async enqueue(id?: string) {
    this.tail = this.tail.then(async () => {
      try {
        return await this.resume(id);
      } catch {
        // Keep D1 details out of RPC errors.
        console.error(
          "Checkout release interrupted",
          this.ctx.id.name ?? this.ctx.id.toString()
        );

        return "interrupted";
      }
    });

    return await this.tail;
  }

  private async resume(id?: string): Promise<ReleaseResult> {
    const { storage } = this.ctx;
    const pending = await storage.get<Pending>(PENDING);
    const checkoutId = pending?.id ?? id;

    if (checkoutId === undefined) {
      return "unchanged";
    }

    const attempts = pending?.attempts ?? 0;
    await storage.transaction(async (tx) => {
      await tx.put<Pending>(PENDING, {
        id: checkoutId,
        attempts: attempts + 1,
      });
      await tx.setAlarm(Date.now() + Math.min(60, 2 ** attempts) * MINUTE_MS);
    });

    const released = await finish(checkoutId);
    await storage.transaction(async (tx) => {
      await tx.delete(PENDING);
      await tx.deleteAlarm();
    });

    return released;
  }
}
