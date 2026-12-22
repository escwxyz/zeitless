import type { Access, FilterOptions } from "payload";

import { relationId } from "@/lib/relations";
import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";
import type { Shipment } from "@/payload-types";

import { shippedPieces } from "./shipments.server";

// As for Orders: Staff see every Shipment, a Customer with an Account those of their own Orders.
// A Guest sees theirs on the Order page the private link opens.
export const readShipments: Access = ({ req }) => {
  if (hasRole(req.user, ...STAFF_ROLES)) {
    return true;
  }

  return req.user ? { "order.account": { equals: req.user.id } } : false;
};

// Payload checks a relationship against its filter on every save. A Shipment's Order and Pieces
// can't change once it exists, so the filters only guide Staff creating one.

// Staff pick a Shipment's Order from those that may ship
export const shippableOrders: FilterOptions = ({ id }) =>
  id === undefined ? { state: { equals: "confirmed" } } : true;

// Staff pick a Shipment's Pieces from its Order's Pieces that haven't left yet
export const piecesLeftToSend: FilterOptions<Shipment> = async ({
  id,
  data,
  req,
}) => {
  if (id !== undefined) {
    return true;
  }

  const orderId = relationId(data.order);

  if (orderId === undefined) {
    return false;
  }

  const order = await req.payload.findByID({
    collection: "orders",
    id: orderId,
    depth: 0,
    overrideAccess: true,
    req,
  });

  const shipped = await shippedPieces(req.payload, orderId);

  return {
    id: {
      in: order.lines
        .map(({ piece }) => relationId(piece)!)
        .filter((piece) => !shipped.has(piece)),
    },
  };
};
