import type { Access, CollectionConfig, FieldAccess } from "payload";

import { COUNTRY_OPTIONS } from "@/commerce/countries";
import { chargedAmountField, writtenByCommerce } from "@/commerce/fields";
import { ORDER_STATE_LABELS, ORDER_STATES, SHIPPABLE_ORDER_STATES } from "@/commerce/order-state";
import { hiddenField, isStaffField, nobody } from "@/lib/auth/access";
import { hasRole, STAFF_ROLES } from "@/lib/auth/roles";
import type { Order } from "@/payload-types";

import { chargedLineFields, pricingFields } from "./checkouts";

// Staff see every Order; a Customer with an Account sees their own. A Guest reaches theirs
// through the private link in its confirmation email, which the storefront resolves.
const readOrders: Access = ({ req }) => {
  if (hasRole(req.user, ...STAFF_ROLES)) {
    return true;
  }

  return req.user ? { account: { equals: req.user.id } } : false;
};

// Staff may enter the carrier and tracking number only once the Cancellation Window has closed
const canEnterShipment: FieldAccess<Order> = ({ req, doc }) =>
  hasRole(req.user, ...STAFF_ROLES) &&
  doc !== undefined &&
  SHIPPABLE_ORDER_STATES.includes(doc.state);

const shipmentInput = {
  create: hiddenField,
  update: canEnterShipment,
} as const;

// What a Checkout becomes once its payment succeeds. Created and moved between states only by
// the commerce module; Staff fill in the Shipment.
export const Orders: CollectionConfig = {
  slug: "orders",
  admin: {
    group: "Sales",
    useAsTitle: "orderNumber",
    defaultColumns: ["orderNumber", "email", "state", "total", "currency", "paidAt"],
    listSearchableFields: ["orderNumber", "email"],
  },
  access: {
    read: readOrders,
    create: nobody,
    update: ({ req }) => hasRole(req.user, ...STAFF_ROLES),
    delete: nobody,
  },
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
      relationTo: "users",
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
    {
      name: "shipment",
      type: "group",
      admin: {
        description: "Enter the carrier and tracking number once the parcel is sent.",
      },
      fields: [
        {
          type: "row",
          fields: [
            {
              name: "carrier",
              type: "text",
              access: shipmentInput,
              admin: { width: "50%" },
            },
            {
              name: "trackingNumber",
              type: "text",
              access: shipmentInput,
              admin: { width: "50%" },
            },
          ],
        },
        {
          type: "row",
          fields: [
            {
              name: "shippedAt",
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
