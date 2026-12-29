import type { CollectionConfig } from "payload";

import { moneyField } from "@/modules/ecommerce/commerce/commerce.field";
import {
  hiddenField,
  isStaff,
  isStaffField,
} from "@/modules/system/auth/auth.access";

import { PIECE_STATE_LABELS, PIECE_STATES } from "./piece-state";
import { deleteDrafts, readPieces } from "./pieces.access";
import { recordPrice } from "./pieces.hook";
import { checkState } from "./pieces.validation";

// One physical, one-of-a-kind garment or accessory. A Piece is its own listing.
export const Pieces: CollectionConfig = {
  slug: "pieces",
  admin: {
    group: "Catalogue",
    useAsTitle: "title",
    defaultColumns: ["title", "state", "price", "drop", "updatedAt"],
    listSearchableFields: ["title", "sizeLabel"],
  },
  access: {
    read: readPieces,
    create: isStaff,
    update: isStaff,
    delete: deleteDrafts,
  },
  hooks: {
    beforeChange: [checkState, recordPrice],
  },
  versions: false,
  fields: [
    {
      type: "tabs",
      // The SEO plugin adds its tab after this one. Payload only shows fields in the sidebar from
      // outside the tabs.
      tabs: [
        {
          label: "Piece",
          fields: [
            {
              name: "heldByCheckout",
              type: "text",
              access: {
                create: hiddenField,
                update: hiddenField,
                read: hiddenField,
              },
              admin: { hidden: true },
            },
            { name: "title", type: "text", required: true },
            {
              name: "photos",
              type: "upload",
              relationTo: "images",
              hasMany: true,
              admin: {
                description: "The first photo is the one shown in listings.",
              },
            },
            { name: "description", type: "textarea" },
            {
              type: "row",
              fields: [
                {
                  name: "season",
                  type: "group",
                  admin: {
                    description: "The brand's release, for example 2026 AW.",
                    width: "50%",
                  },
                  fields: [
                    {
                      type: "row",
                      fields: [
                        {
                          name: "year",
                          type: "number",
                          min: 1900,
                          max: 2100,
                          admin: { step: 1, width: "50%" },
                        },
                        {
                          name: "half",
                          type: "select",
                          options: [
                            { label: "SS", value: "ss" },
                            { label: "AW", value: "aw" },
                          ],
                          admin: { width: "50%" },
                        },
                      ],
                    },
                  ],
                },
                {
                  name: "era",
                  type: "select",
                  options: [
                    "Pre-1970s",
                    "1970s",
                    "1980s",
                    "1990s",
                    "Y2K",
                    "2010s",
                    "2020s",
                  ],
                  admin: {
                    description: "For Pieces that can't be dated to a Season.",
                    width: "50%",
                  },
                },
              ],
            },
            {
              type: "row",
              fields: [
                {
                  name: "sizeLabel",
                  type: "text",
                  admin: {
                    description:
                      "As printed on the tag, for example M or 32/32.",
                    width: "33%",
                  },
                  required: true,
                },
                {
                  name: "condition",
                  type: "select",
                  required: true,
                  options: [
                    { label: "Deadstock", value: "deadstock" },
                    { label: "Like new", value: "like-new" },
                    { label: "Good", value: "good" },
                    { label: "Worn", value: "worn" },
                  ],
                  admin: { width: "33%" },
                },
                {
                  name: "fit",
                  type: "select",
                  options: [
                    { label: "Menswear", value: "menswear" },
                    { label: "Womenswear", value: "womenswear" },
                    { label: "Unisex", value: "unisex" },
                  ],
                  admin: { width: "33%" },
                },
              ],
            },
            {
              name: "conditionNote",
              type: "textarea",
              admin: {
                description: "Every flaw a Customer should know about.",
              },
            },
            {
              name: "measurements",
              type: "array",
              labels: { singular: "Measurement", plural: "Measurements" },
              fields: [
                {
                  type: "row",
                  fields: [
                    {
                      name: "name",
                      type: "select",
                      required: true,
                      options: [
                        "Pit to pit",
                        "Length",
                        "Shoulder",
                        "Sleeve",
                        "Waist",
                        "Hip",
                        "Inseam",
                        "Rise",
                        "Leg opening",
                        "Insole",
                      ],
                      admin: { width: "50%" },
                    },
                    {
                      name: "cm",
                      type: "number",
                      required: true,
                      min: 0,
                      admin: { width: "50%" },
                    },
                  ],
                },
              ],
            },
            {
              type: "row",
              fields: [
                moneyField({
                  name: "price",
                  label: "Price",
                  admin: { width: "50%" },
                }),
                moneyField({
                  name: "cost",
                  label: "Cost",
                  access: {
                    read: isStaffField,
                    create: isStaffField,
                    update: isStaffField,
                  },
                  admin: {
                    width: "50%",
                    description:
                      "What the shop paid, for the Margin Scheme. Never shown to Customers. EUR in cents.",
                  },
                }),
              ],
            },
            {
              name: "priceHistory",
              type: "array",
              access: { read: isStaffField },
              admin: {
                readOnly: true,
                initCollapsed: true,
                description:
                  "Every Price this Piece has had, for the Previous Price.",
              },
              fields: [
                { name: "price", type: "number", required: true },
                { name: "from", type: "date", required: true },
              ],
            },
          ],
        },
      ],
    },
    {
      name: "state",
      type: "select",
      required: true,
      defaultValue: "draft",
      index: true,
      options: PIECE_STATES.map((value) => ({
        label: PIECE_STATE_LABELS[value],
        value,
      })),
      admin: {
        position: "sidebar",
        description:
          "Held and Sold are set by Checkouts and Orders, never by hand.",
      },
    },
    {
      name: "slug",
      type: "slug",
      useAsSlug: "title",
      admin: {
        position: "sidebar",
      },
    },
    {
      name: "brands",
      type: "relationship",
      relationTo: "brands",
      hasMany: true,
      index: true,
      required: true,
      admin: {
        description: "A collaboration has several Brands.",
        position: "sidebar",
      },
    },
    {
      name: "category",
      type: "relationship",
      relationTo: "categories",
      index: true,
      required: true,
      admin: {
        position: "sidebar",
      },
    },
    {
      name: "drop",
      type: "relationship",
      relationTo: "drops",
      index: true,
      filterOptions: { releasedAt: { exists: false } },
      admin: { position: "sidebar" },
    },
    {
      name: "styles",
      type: "relationship",
      relationTo: "styles",
      hasMany: true,
      index: true,
      admin: {
        position: "sidebar",
        description:
          "Pieces can have several Styles, for example 'gorecore' and 'goth'.",
      },
    },
  ],
};
