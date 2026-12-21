import type { Endpoint, PayloadRequest } from "payload";
import { z } from "zod";

import { loadCommerce } from "@/modules/ecommerce/commerce/load-commerce";
import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

const orderId = (req: PayloadRequest) =>
  z.string().min(1).safeParse(req.routeParams?.id);

const cancelBody = z.object({
  reason: z.string().optional(),
  outcomes: z.record(z.string(), z.enum(["available", "retired"])).optional(),
});

async function staffAction(
  req: PayloadRequest,
  action: (id: string) => Promise<void>
): Promise<Response> {
  if (!hasRole(req.user, ...STAFF_ROLES)) {
    return Response.json({ message: "Staff only." }, { status: 403 });
  }

  const id = orderId(req);

  if (!id.success) {
    return Response.json({ message: "Which Order?" }, { status: 400 });
  }

  const { CommerceError } =
    await import("@/modules/ecommerce/commerce/commerce-error");

  try {
    await action(id.data);
  } catch (error) {
    // A move the Order's state doesn't allow: say why, for Staff to see
    if (error instanceof CommerceError) {
      return Response.json(
        { code: error.code, message: error.message },
        { status: 409 }
      );
    }

    throw error;
  }

  return Response.json({ ok: true });
}

export const orderEndpoints: Endpoint[] = [
  {
    // Staff cancel a Paid or Confirmed Order with a full refund, deciding where each Piece goes
    path: "/:id/cancel",
    method: "post",
    handler: async (req) => {
      const body = cancelBody.safeParse(await req.json?.());

      if (!body.success) {
        return Response.json({ message: "Invalid request." }, { status: 400 });
      }

      return await staffAction(req, async (id) => {
        const shop = await loadCommerce();

        await shop.cancelOrder(id, { by: "staff", ...body.data });
      });
    },
  },
  {
    path: "/:id/delivered",
    method: "post",
    handler: async (req) =>
      await staffAction(req, async (id) => {
        const shop = await loadCommerce();

        await shop.markDelivered(id);
      }),
  },
];
