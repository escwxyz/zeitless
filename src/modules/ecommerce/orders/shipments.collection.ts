import type { CollectionConfig } from "payload";

import {
  never,
  writtenByCommerce,
} from "@/modules/ecommerce/commerce/commerce.field";
import { isStaff, nobody } from "@/modules/system/auth/auth.access";

import {
  piecesLeftToSend,
  readShipments,
  shippableOrders,
} from "./shipments.access";
import { shipmentEndpoints } from "./shipments.endpoint";
import { correctTracking, sendOnCreate } from "./shipments.hook";
import { checkShipment } from "./shipments.validation";

// Some of an Order's Pieces travelling together. Staff create a Shipment once it is sent; the
// commerce module records it as sent, and later as delivered.
export const Shipments: CollectionConfig = {
  slug: "shipments",
  admin: {
    group: "Sales",
    useAsTitle: "trackingNumber",
    defaultColumns: [
      "order",
      "carrier",
      "trackingNumber",
      "sentAt",
      "deliveredAt",
    ],
    listSearchableFields: ["trackingNumber"],
    components: {
      edit: {
        beforeDocumentControls: [
          "/modules/ecommerce/orders/shipment-actions.admin#ShipmentActions",
        ],
      },
    },
  },
  endpoints: shipmentEndpoints,
  hooks: {
    beforeChange: [checkShipment],
    afterChange: [sendOnCreate, correctTracking],
  },
  access: {
    read: readShipments,
    create: isStaff,
    update: isStaff,
    delete: nobody,
  },
  versions: false,
  fields: [
    {
      name: "order",
      type: "relationship",
      relationTo: "orders",
      required: true,
      index: true,
      access: { update: never },
      filterOptions: shippableOrders,
      admin: { position: "sidebar" },
    },
    {
      name: "pieces",
      type: "relationship",
      relationTo: "pieces",
      hasMany: true,
      required: true,
      access: { update: never },
      filterOptions: piecesLeftToSend,
      admin: {
        description:
          "The Order's Pieces in this Shipment. Each Piece travels in exactly one Shipment.",
      },
    },
    {
      type: "row",
      fields: [
        {
          name: "carrier",
          type: "text",
          required: true,
          defaultValue: "DHL",
          admin: { width: "50%" },
        },
        {
          name: "trackingNumber",
          type: "text",
          required: true,
          admin: { width: "50%" },
        },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "sentAt",
          type: "date",
          access: writtenByCommerce,
          admin: { readOnly: true, width: "50%" },
        },
        {
          name: "deliveredAt",
          type: "date",
          access: writtenByCommerce,
          admin: { readOnly: true, width: "50%" },
        },
      ],
    },
  ],
};
