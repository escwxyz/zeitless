import type { CollectionBeforeChangeHook } from "payload";
import { ValidationError } from "payload";

import { relationId } from "@/lib/relations";
import { COMMERCE_CONTEXT } from "@/modules/ecommerce/commerce/commerce.access";
import type { Shipment } from "@/payload-types";

import { findOrder } from "./orders.server";
import { shipmentProblem } from "./shipments.server";

// A Shipment Staff create must carry Pieces of a Confirmed Order that haven't left yet
export const checkShipment: CollectionBeforeChangeHook<Shipment> = async ({
  data,
  operation,
  req,
}) => {
  if (operation !== "create" || req.context[COMMERCE_CONTEXT] === true) {
    return data;
  }

  const orderId = relationId(data.order);

  if (orderId === undefined) {
    throw new ValidationError({
      collection: "shipments",
      errors: [{ path: "order", message: "Choose the Order this is for." }],
      req,
    });
  }

  const problem = await shipmentProblem(
    req.payload,
    await findOrder(req.payload, orderId),
    (data.pieces ?? []).map((piece) => relationId(piece)!)
  );

  if (problem !== null) {
    throw new ValidationError({
      collection: "shipments",
      errors: [
        {
          path: problem.code === "not-shippable" ? "order" : "pieces",
          message: problem.message,
        },
      ],
      req,
    });
  }

  return data;
};
