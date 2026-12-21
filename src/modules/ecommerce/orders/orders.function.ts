import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { pageNotFound } from "@/lib/not-found";

const tokenInput = z.object({ token: z.string().min(20) });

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

    return await orderView(await shopPayload(), order);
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

/** Every Order of the signed-in Account. */
export const getAccountOrders = createServerFn({ method: "GET" }).handler(
  async () => {
    const [{ getRequestHeaders }, { getAuth }, { orderView }, { shopPayload }] =
      await Promise.all([
        import("@tanstack/react-start/server"),
        import("@/modules/system/auth/auth.server"),
        import("./order-view.server"),
        import("@/lib/payload.server"),
      ]);

    const session = await getAuth().api.getSession({
      headers: getRequestHeaders(),
    });

    if (session === null) {
      return [];
    }

    // Guest Orders placed with this email since it was verified
    if (session.user.emailVerified) {
      const { getCommerce } =
        await import("@/modules/ecommerce/commerce/runtime.server");

      const commerce = await getCommerce();

      await commerce.attachGuestOrders(session.user.email, session.user.id);
    }

    const payload = await shopPayload();

    const { docs } = await payload.find({
      collection: "orders",
      where: { account: { equals: session.user.id } },
      depth: 0,
      sort: "-paidAt",
      pagination: false,
      overrideAccess: true,
    });

    return await Promise.all(
      docs.map(async (order) => await orderView(payload, order))
    );
  }
);
