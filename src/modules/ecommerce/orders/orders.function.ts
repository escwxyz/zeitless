import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { pageNotFound } from "@/lib/not-found";

// Any other text finds no Order, which is a 404 like a link that never existed
const tokenInput = z.object({ token: z.string() });

export const getOrderByLink = createServerFn({ method: "GET" })
  .validator(tokenInput)
  .handler(async ({ data: { token } }) => {
    const [{ getCommerce }, { orderView }, { shopPayload }] = await Promise.all(
      [
        import("@/modules/ecommerce/commerce/runtime.server"),
        import("./order-view.server"),
        import("@/lib/payload.server"),
      ]
    );

    const commerce = await getCommerce();
    const order = await commerce.findOrderByLink(token);

    if (order === null) {
      pageNotFound();
    }

    return {
      order: await orderView(await shopPayload(), order),
      readAt: new Date().toISOString(),
    };
  });

/** The Customer cancels inside the Cancellation Window, from the private link. */
export const cancelOrderByLink = createServerFn({ method: "POST" })
  .validator(tokenInput)
  .handler(async ({ data: { token } }) => {
    const [{ getCommerce }, { CommerceError }] = await Promise.all([
      import("@/modules/ecommerce/commerce/runtime.server"),
      import("@/modules/ecommerce/commerce/commerce-error"),
    ]);

    const commerce = await getCommerce();
    const order = await commerce.findOrderByLink(token);

    if (order === null) {
      pageNotFound();
    }

    try {
      await commerce.cancelOrder(order.id, { by: "customer" });

      return null;
    } catch (error) {
      if (error instanceof CommerceError) {
        return error.message;
      }

      throw error;
    }
  });

/** Every Order of the signed-in Account, or `null` when nobody is signed in. */
export const getAccountOrders = createServerFn({ method: "GET" }).handler(
  async () => {
    const [
      { getRequestHeaders },
      { getAuth },
      { accountOrders },
      { shopPayload },
    ] = await Promise.all([
      import("@tanstack/react-start/server"),
      import("@/modules/system/auth/auth.server"),
      import("./account-orders.server"),
      import("@/lib/payload.server"),
    ]);

    const readAt = new Date().toISOString();

    const session = await getAuth().api.getSession({
      headers: getRequestHeaders(),
    });

    if (session === null) {
      return null;
    }

    const { user } = session;

    // Guest Orders placed with this email since it was verified
    if (user.emailVerified) {
      const { getCommerce } =
        await import("@/modules/ecommerce/commerce/runtime.server");

      const commerce = await getCommerce();

      await commerce.attachGuestOrders(user.email, user.id);
    }

    return {
      orders: await accountOrders(await shopPayload(), user.id),
      readAt,
    };
  }
);
