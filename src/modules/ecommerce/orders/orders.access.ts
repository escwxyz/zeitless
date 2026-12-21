import type { Access, FieldAccess } from "payload";

import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";
import type { Order } from "@/payload-types";

import { SHIPPABLE_ORDER_STATES } from "./order-state";

// Staff see every Order; a Customer with an Account sees their own. A Guest reaches theirs
// through the private link in its confirmation email, which the storefront resolves.
export const readOrders: Access = ({ req }) => {
  if (hasRole(req.user, ...STAFF_ROLES)) {
    return true;
  }

  return req.user ? { account: { equals: req.user.id } } : false;
};

// Staff may enter the carrier and tracking number only once the Cancellation Window has closed
export const canEnterShipment: FieldAccess<Order> = ({ req, doc }) =>
  hasRole(req.user, ...STAFF_ROLES) &&
  doc !== undefined &&
  SHIPPABLE_ORDER_STATES.includes(doc.state);
