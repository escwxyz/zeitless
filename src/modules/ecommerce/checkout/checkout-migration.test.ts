import { env } from "cloudflare:workers";
import { createPayloadRequest } from "payload";
import { describe, expect, it } from "vite-plus/test";

import * as progress from "@/migrations/20261221_185217_checkout_release_progress";
import * as ownership from "@/migrations/20261221_191306_hold_ownership";
import * as versions from "@/migrations/20261226_154249_disable_versions";
import * as releaseIndex from "@/migrations/20270101_131138_checkout_release_index";
import {
  customer,
  openShop,
  pieceStates,
  runCron,
  seedPiece,
  seedSettings,
  startedCheckout,
} from "@/test/shop";

describe("Checkout migration", () => {
  it("replays only proven historical Holds and reports conflicting Checkout lines", async () => {
    const shop = await openShop();
    const { payload } = shop;
    await seedSettings(payload);

    const pieces = await Promise.all(
      Array.from({ length: 6 }, async () => await seedPiece(payload))
    );

    const pieceIds = pieces.map(({ id }) => id);
    const [clean, interrupted, paid, current, unproven, disputed] = pieceIds;

    const start = async (...ids: string[]) => {
      const { checkoutId } = await startedCheckout(shop, customer(), ids);

      return checkoutId;
    };

    const finished = await start(clean);
    await shop.commerce.abandonCheckout(finished);
    const old = await start(paid, current);
    await shop.commerce.abandonCheckout(old);
    const pending = await start(interrupted);
    const completed = await start(paid);
    const earlier = await start(disputed);
    await shop.commerce.abandonCheckout(earlier);
    const active = await start(current, disputed);
    const noSession = await start(unproven);

    // Recreate the database before Checkout releases recorded progress.
    const args = {
      db: payload.db.drizzle,
      payload,
      req: await createPayloadRequest({ payload }),
    };

    await releaseIndex.down(args);
    await versions.down(args);
    await ownership.down(args);
    await progress.down(args);

    await env.DATABASE.prepare(
      "UPDATE checkouts SET state = 'expired' WHERE id = ?"
    )
      .bind(pending)
      .run();
    await env.DATABASE.prepare(
      "UPDATE checkouts SET state = 'completed' WHERE id = ?"
    )
      .bind(completed)
      .run();
    await env.DATABASE.prepare(
      "UPDATE checkouts SET updated_at = '2027-03-01T09:50:00.000Z'"
    ).run();

    await env.DATABASE.prepare(
      "UPDATE checkouts SET state = 'abandoned', stripe_session_id = NULL WHERE id = ?"
    )
      .bind(noSession)
      .run();

    // The old progress migration treated an active line as proof of ownership,
    // even if that Checkout never reached Stripe.
    await env.DATABASE.prepare(
      "UPDATE checkouts SET state = 'completed' WHERE id = ?"
    )
      .bind(earlier)
      .run();
    await env.DATABASE.prepare(
      "UPDATE checkouts SET stripe_session_id = NULL WHERE id = ?"
    )
      .bind(active)
      .run();

    await progress.up(args);
    await ownership.up(args);
    await versions.up(args);
    await releaseIndex.up(args);

    const pendingRows = await env.DATABASE.prepare(
      "SELECT id FROM checkouts WHERE state != 'active' AND released_at IS NULL AND release_blocked = 0"
    ).all();

    expect(pendingRows.results).toStrictEqual([{ id: pending }]);

    const report = await env.DATABASE.prepare(
      "SELECT checkout_id, piece_id FROM checkout_release_reconciliation"
    ).all();

    expect(report.results).toStrictEqual(
      expect.arrayContaining([
        { checkout_id: old, piece_id: paid },
        { checkout_id: old, piece_id: current },
        { checkout_id: earlier, piece_id: disputed },
        { checkout_id: active, piece_id: disputed },
        { checkout_id: active, piece_id: current },
        { checkout_id: noSession, piece_id: unproven },
        { checkout_id: completed, piece_id: paid },
      ])
    );

    await runCron(shop);

    await expect(pieceStates(payload, pieceIds)).resolves.toStrictEqual([
      "available",
      "available",
      "held",
      "held",
      "held",
      "held",
    ]);
  });
});
