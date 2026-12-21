import type { CollectionAfterChangeHook } from "payload";

import { COMMERCE_CONTEXT } from "@/modules/ecommerce/commerce/commerce.access";
import { loadCommerce } from "@/modules/ecommerce/commerce/load-commerce";
import type { Order } from "@/payload-types";

const isEntered = (value: string | null | undefined): value is string =>
  value !== null && value !== undefined && value.trim() !== "";

/** Staff entering or correcting the carrier and tracking number ships the Order. */
export const shipOnTracking: CollectionAfterChangeHook<Order> = async ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (operation !== "update" || req.context[COMMERCE_CONTEXT] === true) {
    return doc;
  }

  const carrier = doc.shipment?.carrier;
  const trackingNumber = doc.shipment?.trackingNumber;

  const changed =
    carrier !== previousDoc.shipment?.carrier ||
    trackingNumber !== previousDoc.shipment?.trackingNumber;

  if (!changed || !isEntered(carrier) || !isEntered(trackingNumber)) {
    return doc;
  }

  const shop = await loadCommerce();

  return await shop.shipOrder(doc.id, carrier, trackingNumber);
};
