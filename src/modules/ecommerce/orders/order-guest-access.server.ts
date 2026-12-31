import type { BasePayload } from "payload";

import { normalizeEmail } from "@/lib/email";
import { hashToken } from "@/lib/tokens";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { Order } from "@/payload-types";

/** How a Guest reaches their Orders: a private link, or an Account opened later. */
export function createGuestAccess({ payload }: { payload: BasePayload }) {
  /** Attaches every Order placed with an email address to the Account that now owns it. */
  async function attachGuestOrders(
    email: string,
    accountId: string
  ): Promise<number> {
    const { docs } = await payload.update({
      collection: "orders",
      where: {
        and: [
          { email: { equals: normalizeEmail(email) } },
          { account: { exists: false } },
        ],
      },
      data: { account: accountId },
      depth: 0,
      ...asCommerce,
    });

    return docs.length;
  }

  /** The Order behind a private link from a confirmation email. */
  async function findOrderByLink(token: string): Promise<Order | null> {
    const { docs } = await payload.find({
      collection: "orders",
      where: { linkTokenHash: { equals: await hashToken(token) } },
      depth: 0,
      limit: 1,
      ...asCommerce,
    });

    return docs[0] ?? null;
  }

  /** The Order with this number, if it belongs to this email address or Account. */
  async function findOrderByNumber(
    orderNumber: string,
    owner: { email: string } | { accountId: string }
  ): Promise<Order | null> {
    const { docs } = await payload.find({
      collection: "orders",
      where: {
        and: [
          { orderNumber: { equals: orderNumber.trim().toUpperCase() } },
          "email" in owner
            ? { email: { equals: normalizeEmail(owner.email) } }
            : { account: { equals: owner.accountId } },
        ],
      },
      depth: 0,
      limit: 1,
      ...asCommerce,
    });

    return docs[0] ?? null;
  }

  return { attachGuestOrders, findOrderByLink, findOrderByNumber };
}
