import type { CollectionConfig } from "payload";

import {
  chargedLineFields,
  pricingFields,
} from "@/modules/ecommerce/checkout/checkout.field";
import {
  chargedAmountField,
  never,
  writtenByCommerce,
} from "@/modules/ecommerce/commerce/commerce.field";
import { optionalAddressField } from "@/modules/ecommerce/shipping/address.field";
import { COUNTRY_OPTIONS } from "@/modules/ecommerce/shipping/countries";
import {
  isAdmin,
  isStaff,
  isStaffField,
  nobody,
} from "@/modules/system/auth/auth.access";
import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";
import type { Order } from "@/payload-types";

import { ORDER_STATE_LABELS, ORDER_STATES } from "./order-state";
import { orderEndpoints } from "./orders.endpoint";
import { deleteWhatBelongsToOrder, listPiecesToSend } from "./orders.hook";

// What a Checkout becomes once its payment succeeds. Created and moved between states only by
// the commerce module; Staff send its Pieces in Shipments.
export const Orders: CollectionConfig = {
  slug: "orders",
  admin: {
    group: "Sales",
    useAsTitle: "orderNumber",
    defaultColumns: [
      "orderNumber",
      "email",
      "state",
      "total",
      "currency",
      "paidAt",
    ],
    listSearchableFields: ["orderNumber", "email"],
    components: {
      edit: {
        beforeDocumentControls: [
          "/modules/ecommerce/orders/order-actions.admin#OrderActions",
        ],
      },
    },
  },
  endpoints: orderEndpoints,
  access: {
    read: isStaff,
    create: nobody,
    update: ({ req }) => hasRole(req.user, ...STAFF_ROLES),
    // For clearing out test Orders
    delete: isAdmin,
  },
  hooks: {
    beforeDelete: [deleteWhatBelongsToOrder],
  },
  versions: false,
  fields: [
    {
      name: "orderNumber",
      type: "text",
      required: true,
      unique: true,
      access: writtenByCommerce,
      admin: { readOnly: true },
    },
    {
      name: "state",
      type: "select",
      required: true,
      index: true,
      access: writtenByCommerce,
      options: ORDER_STATES.map((value) => ({
        label: ORDER_STATE_LABELS[value],
        value,
      })),
      admin: { position: "sidebar", readOnly: true },
    },
    {
      name: "paidAt",
      type: "date",
      required: true,
      access: writtenByCommerce,
      admin: {
        position: "sidebar",
        readOnly: true,
        date: { pickerAppearance: "dayAndTime" },
      },
    },
    {
      name: "cancellationWindowClosesAt",
      type: "date",
      required: true,
      access: writtenByCommerce,
      admin: {
        position: "sidebar",
        readOnly: true,
        date: { pickerAppearance: "dayAndTime" },
        description: "Staff don't pack an Order before this.",
      },
    },
    {
      name: "email",
      type: "email",
      required: true,
      index: true,
      access: writtenByCommerce,
      admin: { readOnly: true },
    },
    {
      name: "account",
      type: "relationship",
      relationTo: "customers",
      index: true,
      access: writtenByCommerce,
      admin: { readOnly: true, position: "sidebar" },
    },
    {
      name: "checkout",
      type: "relationship",
      relationTo: "checkouts",
      access: { ...writtenByCommerce, read: isStaffField },
      admin: { readOnly: true, position: "sidebar" },
    },
    {
      type: "collapsible",
      label: "Pieces and amounts",
      fields: [
        ...pricingFields({
          access: writtenByCommerce,
          admin: { readOnly: true },
        }),
        {
          name: "lines",
          type: "array",
          required: true,
          access: writtenByCommerce,
          admin: { readOnly: true },
          fields: chargedLineFields,
        },
        {
          type: "row",
          fields: [
            {
              name: "shippingZone",
              type: "relationship",
              relationTo: "shipping-zones",
              required: true,
              access: writtenByCommerce,
              admin: { readOnly: true, width: "33%" },
            },
            chargedAmountField({
              name: "shippingAmount",
              label: "Shipping Rate charged",
              required: true,
              admin: { width: "33%" },
            }),
            chargedAmountField({
              name: "total",
              required: true,
              admin: { width: "33%" },
            }),
          ],
        },
      ],
    },
    {
      name: "shippingAddress",
      type: "group",
      access: writtenByCommerce,
      admin: { readOnly: true },
      fields: [
        { name: "name", type: "text", required: true },
        { name: "line1", type: "text", required: true },
        { name: "line2", type: "text" },
        {
          type: "row",
          fields: [
            { name: "postalCode", type: "text" },
            { name: "city", type: "text", required: true },
            { name: "region", type: "text" },
          ],
        },
        {
          name: "country",
          type: "select",
          required: true,
          options: COUNTRY_OPTIONS,
        },
      ],
    },
    optionalAddressField({
      name: "invoiceAddress",
      access: writtenByCommerce,
      admin: {
        readOnly: true,
        description: "Empty when it is the shipping address.",
      },
    }),
    {
      name: "piecesToSend",
      type: "relationship",
      relationTo: "pieces",
      hasMany: true,
      virtual: true,
      access: { read: isStaffField, create: never, update: never },
      hooks: { afterRead: [listPiecesToSend] },
      admin: {
        readOnly: true,
        description: "The Pieces not in a sent Shipment yet.",
      },
    },
    {
      name: "shipments",
      type: "join",
      collection: "shipments",
      on: "order",
      admin: {
        description:
          "The Shipments this Order's Pieces travel in. Create one once it has been sent.",
      },
    },
    {
      name: "cancellation",
      type: "group",
      access: writtenByCommerce,
      admin: {
        readOnly: true,
        condition: (data: Partial<Order>) => data.state === "cancelled",
      },
      fields: [
        { name: "cancelledAt", type: "date" },
        {
          name: "cancelledBy",
          type: "select",
          options: [
            { label: "Customer", value: "customer" },
            { label: "Staff", value: "staff" },
          ],
        },
        { name: "reason", type: "textarea" },
        {
          // Staff's choice when cancelling, kept so a retried cancellation sends each Piece
          // where they decided. A Piece left out goes back to Available.
          name: "retiredPieces",
          type: "relationship",
          relationTo: "pieces",
          hasMany: true,
        },
        // A cancellation finishes in steps that can each fail: the refund, then the Pieces and
        // the email. These record how far it got, so a retry or the scheduled work completes it.
        { name: "refundedAt", type: "date" },
        { name: "completedAt", type: "date" },
      ],
    },
    {
      name: "stripe",
      type: "group",
      access: { ...writtenByCommerce, read: isStaffField },
      admin: { readOnly: true },
      fields: [
        { name: "checkoutSessionId", type: "text", index: true },
        { name: "paymentIntentId", type: "text", index: true },
      ],
    },
    {
      // A hash of the token in the Order's private link; the token itself is never stored
      name: "linkTokenHash",
      type: "text",
      unique: true,
      access: { ...writtenByCommerce, read: () => false },
      admin: { hidden: true },
    },
    {
      name: "withdrawals",
      type: "join",
      collection: "withdrawals",
      on: "order",
    },
  ],
};
