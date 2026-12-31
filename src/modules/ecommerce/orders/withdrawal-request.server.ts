import type { BasePayload } from "payload";

import { MINUTE_MS } from "@/lib/clock";
import type { Clock } from "@/lib/clock";
import { relationId } from "@/lib/relations";
import { asVisitor } from "@/lib/visitor.access";
import {
  findPieces,
  linePieces,
} from "@/modules/ecommerce/catalogue/pieces.server";
import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { Notifications } from "@/modules/system/notifications/email.queue";
import type { Order, Withdrawal } from "@/payload-types";

import { findOrder } from "./orders.server";
import { lastDeliveredAt } from "./shipments.server";
import { withdrawalProblem } from "./withdrawal-period";
import { returnedPieces, withdrawalsOf } from "./withdrawal-view.server";

// The request that recorded a Withdrawal may still be sending its emails until then
const RESUME_AFTER_MS = 2 * MINUTE_MS;

const isSet = (value: string | null | undefined) => (value ?? "") !== "";

export interface WithdrawalRequestDeps {
  payload: BasePayload;
  notifications: Notifications;
  clock: Clock;
  shopUrl: string;
}

export interface WithdrawalRequest {
  /** The name the Customer gave. */
  name: string;
  pieces: readonly string[];
}

/** A Customer withdraws from an Order on the website, as § 356a BGB asks shops to let them. */
export function createWithdrawalRequests({
  payload,
  notifications,
  clock,
  shopUrl,
}: WithdrawalRequestDeps) {
  /** What both emails say: who withdrew from what, and when. */
  async function statement(order: Order, withdrawal: Withdrawal) {
    const ids = returnedPieces(withdrawal);
    const pieces = await findPieces(payload, ids);
    const titles = new Map(pieces.map(({ id, title }) => [id, title]));

    return {
      orderNumber: order.orderNumber,
      customerName: withdrawal.customerName ?? "",
      pieces: ids.flatMap((id) => titles.get(id) ?? []),
      receivedAt: withdrawal.notifiedAt,
    };
  }

  /** The proof of receipt the law asks for. */
  async function acknowledge(
    order: Order,
    withdrawal: Withdrawal
  ): Promise<void> {
    await notifications.send({
      kind: "withdrawal-received",
      to: order.email,
      ...(await statement(order, withdrawal)),
      policyUrl: `${shopUrl}/legal/withdrawal-policy`,
    });
  }

  /** Tells Staff at the shop's contact address, if it has one. */
  async function tellStaff(
    order: Order,
    withdrawal: Withdrawal
  ): Promise<void> {
    const { contactEmail } = await payload.findGlobal({
      slug: "site-settings",
      select: { contactEmail: true },
      ...asVisitor,
    });

    if ((contactEmail ?? "") !== "") {
      await notifications.send({
        kind: "staff-withdrawal",
        to: contactEmail ?? "",
        ...(await statement(order, withdrawal)),
        sent: order.state === "shipped" || order.state === "delivered",
        url: `${shopUrl}/admin/collections/withdrawals/${withdrawal.id}`,
      });
    }
  }

  /**
   * Emails the Customer and Staff, and records it once both emails are queued. If that fails
   * part-way, the scheduled work does it again, so one of them may get the email twice.
   */
  async function announce(
    order: Order,
    withdrawal: Withdrawal
  ): Promise<boolean> {
    try {
      // Waits for both, so neither is still being sent once this returns
      const results = await Promise.allSettled([
        acknowledge(order, withdrawal),
        tellStaff(order, withdrawal),
      ]);

      const failed = results.find(({ status }) => status === "rejected");

      if (failed?.status === "rejected") {
        throw failed.reason;
      }

      await payload.update({
        collection: "withdrawals",
        id: withdrawal.id,
        data: { announcedAt: clock.now().toISOString() },
        depth: 0,
        ...asCommerce,
      });

      return true;
    } catch (error) {
      console.error("Could not announce Withdrawal", withdrawal.id, error);

      return false;
    }
  }

  /** Announces Withdrawals whose emails failed. Returns how many it announced. */
  async function announceWithdrawals(now: Date): Promise<number> {
    const { docs } = await payload.find({
      collection: "withdrawals",
      where: {
        and: [
          { customerName: { exists: true } },
          { announcedAt: { exists: false } },
          {
            notifiedAt: {
              less_than: new Date(
                now.getTime() - RESUME_AFTER_MS
              ).toISOString(),
            },
          },
        ],
      },
      depth: 0,
      pagination: false,
      ...asCommerce,
    });

    // One that fails mustn't hold up the others, or the rest of the scheduled work
    const announced = await Promise.allSettled(
      docs.map(async (withdrawal) => {
        const order = await findOrder(payload, relationId(withdrawal.order)!);

        return await announce(order, withdrawal);
      })
    );

    return announced.filter(
      (result) => result.status === "fulfilled" && result.value
    ).length;
  }

  /**
   * Records what the Customer sent, and confirms its receipt by email. Staff settle it once the
   * Pieces are back, or cancel the Order if it hasn't left. Sending the same Withdrawal again only
   * confirms it again.
   */
  async function requestWithdrawal(
    orderId: string,
    { name, pieces }: WithdrawalRequest
  ): Promise<Withdrawal> {
    const order = await findOrder(payload, orderId);
    const asked = new Set(pieces);
    const earlier = await withdrawalsOf(payload, orderId);

    const same = earlier.find((withdrawal) => {
      const ids = returnedPieces(withdrawal);

      return (
        isSet(withdrawal.customerName) &&
        ids.length === asked.size &&
        ids.every((id) => asked.has(id))
      );
    });

    if (same !== undefined) {
      await (isSet(same.announcedAt)
        ? acknowledge(order, same)
        : announce(order, same));

      return same;
    }

    const now = clock.now();

    const problem = withdrawalProblem(
      order,
      await lastDeliveredAt(payload, orderId),
      now
    );

    if (problem !== null) {
      throw new CommerceError("not-withdrawable", problem);
    }

    const ordered = new Set(linePieces(order.lines));

    if (asked.size === 0 || [...asked].some((id) => !ordered.has(id))) {
      throw new CommerceError(
        "foreign-piece",
        "Choose at least one Piece of this Order."
      );
    }

    if (earlier.flatMap(returnedPieces).some((id) => asked.has(id))) {
      throw new CommerceError(
        "already-withdrawn",
        "You have already withdrawn from one of these Pieces. Reload the page to see which."
      );
    }

    const withdrawal = await payload.create({
      collection: "withdrawals",
      data: {
        order: orderId,
        customerName: name,
        notifiedAt: now.toISOString(),
        pieces: [...asked].map((piece) => ({ piece })),
      },
      depth: 0,
      ...asCommerce,
    });

    await announce(order, withdrawal);

    return withdrawal;
  }

  return { requestWithdrawal, announceWithdrawals };
}
