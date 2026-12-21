import { hiddenField } from "@/modules/system/auth/auth.access";

import { canEnterShipment } from "./orders.access";

/** Access for the Shipment fields Staff enter once an Order may ship. */
export const shipmentInput = {
  create: hiddenField,
  update: canEnterShipment,
} as const;
