import type { CollectionAfterChangeHook, RequestContext } from "payload";

import { COMMERCE_CONTEXT } from "@/modules/ecommerce/commerce/commerce.access";
import { loadCommerce } from "@/modules/ecommerce/commerce/load-commerce";
import type { Shipment } from "@/payload-types";

const byStaff = (context: RequestContext) => context[COMMERCE_CONTEXT] !== true;

/** Creating a Shipment in the admin sends it: the Order ships once it is complete. */
export const sendOnCreate: CollectionAfterChangeHook<Shipment> = async ({
  doc,
  operation,
  req,
}) => {
  if (operation !== "create" || !byStaff(req.context)) {
    return doc;
  }

  const shop = await loadCommerce();

  return await shop.recordShipmentSent(doc.id);
};

/** Correcting a sent Shipment's carrier or tracking number tells the Customer again. */
export const correctTracking: CollectionAfterChangeHook<Shipment> = async ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (operation !== "update" || !byStaff(req.context)) {
    return doc;
  }

  if (
    doc.carrier === previousDoc.carrier &&
    doc.trackingNumber === previousDoc.trackingNumber
  ) {
    return doc;
  }

  const shop = await loadCommerce();

  return await shop.correctShipment(doc.id, doc.carrier, doc.trackingNumber);
};
