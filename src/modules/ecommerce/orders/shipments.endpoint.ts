import type { Endpoint } from "payload";

import { loadCommerce } from "@/modules/ecommerce/commerce/load-commerce";

import { staffAction } from "./orders.endpoint";

export const shipmentEndpoints: Endpoint[] = [
  {
    // Staff record that one Shipment reached the Customer
    path: "/:id/delivered",
    method: "post",
    handler: async (req) =>
      await staffAction(
        req,
        async (id) => {
          const shop = await loadCommerce();

          await shop.markShipmentDelivered(id);
        },
        "Shipment"
      ),
  },
];
