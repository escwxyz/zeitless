import type {
  Access,
  CollectionBeforeChangeHook,
  CollectionConfig,
  ValidationFieldError,
} from "payload";
import { ValidationError } from "payload";

import { moneyField } from "@/commerce/fields";
import {
  PIECE_STATE_LABELS,
  PIECE_STATES,
  PUBLIC_PIECE_STATES,
  staffMoveError,
} from "@/commerce/piece-state";
import { relationId } from "@/commerce/relations";
import { isStaff, isStaffField } from "@/lib/auth/access";
import { hasRole, STAFF_ROLES } from "@/lib/auth/roles";
import type { Piece } from "@/payload-types";

/**
 * Set on `req.context` by the commerce module when it moves a Piece between states, so the
 * checks on moves Staff make by hand don't apply to it.
 */
export const COMMERCE_CONTEXT = "commerce";

// Customers see every Piece except Drafts; Staff see all of them
const readPieces: Access = ({ req }) =>
  hasRole(req.user, ...STAFF_ROLES)
    ? true
    : { state: { in: [...PUBLIC_PIECE_STATES] } };

// Only a Piece that was never listed can be deleted; anything else is Retired instead
const deleteDrafts: Access = ({ req }) =>
  hasRole(req.user, ...STAFF_ROLES) ? { state: { equals: "draft" } } : false;

const LISTING_REQUIREMENTS: readonly { path: keyof Piece; label: string }[] = [
  { path: "photos", label: "at least one photo" },
  { path: "brands", label: "at least one Brand" },
  { path: "category", label: "a Category" },
  { path: "sizeLabel", label: "a Size Label" },
  { path: "condition", label: "a Condition" },
  { path: "fit", label: "a Fit" },
  { path: "price", label: "a Price" },
  { path: "cost", label: "a Cost" },
];

const isMissing = (value: Piece[keyof Piece] | undefined) =>
  value === null ||
  value === undefined ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

const checkState: CollectionBeforeChangeHook<Piece> = async ({
  data,
  originalDoc,
  req,
}) => {
  const errors: ValidationFieldError[] = [];
  // On update `data` holds only the submitted fields
  const piece: Partial<Piece> = { ...originalDoc, ...data };
  const from = originalDoc?.state ?? "draft";
  const to = piece.state ?? "draft";

  if (req.context[COMMERCE_CONTEXT] !== true) {
    const dropId = relationId(piece.drop);

    const drop =
      dropId === undefined
        ? null
        : await req.payload.findByID({
            collection: "drops",
            id: dropId,
            depth: 0,
            overrideAccess: true,
            req,
          });

    const message = staffMoveError({
      from,
      to,
      inUnreleasedDrop:
        drop !== null &&
        (drop.releasedAt === null || drop.releasedAt === undefined),
    });

    if (message !== null) {
      errors.push({ path: "state", message });
    }
  }

  if (to !== "draft") {
    for (const { path, label } of LISTING_REQUIREMENTS) {
      if (isMissing(piece[path])) {
        errors.push({
          path,
          message: `A Piece needs ${label} before it leaves Draft.`,
        });
      }
    }
  }

  if (errors.length > 0) {
    throw new ValidationError({ collection: "pieces", errors, req });
  }

  return data;
};

// The price history behind the Previous Price. It is rebuilt from the stored history on every
// save, so it can't be edited through the API.
const recordPrice: CollectionBeforeChangeHook<Piece> = ({
  data,
  originalDoc,
}) => {
  const history = originalDoc?.priceHistory ?? [];
  const price = data.price ?? originalDoc?.price;
  const last = history.at(-1);

  data.priceHistory =
    price !== null && price !== undefined && price !== last?.price
      ? [...history, { price, from: new Date().toISOString() }]
      : history;

  return data;
};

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
  fields: [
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
      name: "drop",
      type: "relationship",
      relationTo: "drops",
      index: true,
      filterOptions: { releasedAt: { exists: false } },
      admin: { position: "sidebar" },
    },
    { name: "title", type: "text", required: true },
    {
      name: "slug",
      type: "slug",
      useAsSlug: "title",
      admin: {
        position: "sidebar",
      },
    },
    {
      name: "photos",
      type: "upload",
      relationTo: "images",
      hasMany: true,
      admin: { description: "The first photo is the one shown in listings." },
    },
    { name: "description", type: "textarea" },

    {
      name: "brands",
      type: "relationship",
      relationTo: "brands",
      hasMany: true,
      index: true,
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
      admin: {
        position: "sidebar",
      },
    },
    {
      name: "styles",
      type: "relationship",
      relationTo: "styles",
      hasMany: true,
      index: true,
    },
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
            description: "As printed on the tag, for example M or 32/32.",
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
      admin: { description: "Every flaw a Customer should know about." },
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
        description: "Every Price this Piece has had, for the Previous Price.",
      },
      fields: [
        { name: "price", type: "number", required: true },
        { name: "from", type: "date", required: true },
      ],
    },
  ],
};
