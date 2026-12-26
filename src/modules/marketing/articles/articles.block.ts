import type { Block } from "payload";

const HIDDEN_DRAFTS =
  "A Draft stays hidden from Customers until it is listed. State and Price are always the current ones.";

/** Pieces shown as cards between two paragraphs. */
export const PiecesBlock: Block = {
  slug: "pieces",
  interfaceName: "PiecesBlock",
  labels: { singular: "Pieces", plural: "Pieces" },
  fields: [
    { name: "heading", type: "text" },
    {
      name: "pieces",
      type: "relationship",
      relationTo: "pieces",
      hasMany: true,
      required: true,
      minRows: 1,
      maxRows: 12,
      admin: { description: HIDDEN_DRAFTS },
    },
  ],
};

/** One Piece named inside a sentence, with its current Price or state beside it. */
export const PieceMentionBlock: Block = {
  slug: "pieceMention",
  interfaceName: "PieceMentionBlock",
  labels: { singular: "Piece mention", plural: "Piece mentions" },
  admin: {
    components: {
      Label:
        "/modules/marketing/articles/piece-mention-label.admin#PieceMentionLabel",
    },
  },
  fields: [
    {
      name: "piece",
      type: "relationship",
      relationTo: "pieces",
      required: true,
      admin: { description: HIDDEN_DRAFTS },
    },
    {
      // Kept beside the Piece, so the sentence still reads when Customers can't see the Piece
      name: "text",
      type: "text",
      required: true,
      admin: {
        description:
          "How the sentence names the Piece, for example “this shell”.",
      },
    },
  ],
};

export const PhotoBlock: Block = {
  slug: "photo",
  interfaceName: "PhotoBlock",
  labels: { singular: "Photo", plural: "Photos" },
  fields: [
    { name: "image", type: "upload", relationTo: "images", required: true },
    { name: "caption", type: "text" },
    {
      name: "wide",
      type: "checkbox",
      defaultValue: false,
      admin: { description: "Wider than the text." },
    },
  ],
};

/** A short note set apart from the text, such as a care tip or how to measure. */
export const CalloutBlock: Block = {
  slug: "callout",
  interfaceName: "CalloutBlock",
  labels: { singular: "Callout", plural: "Callouts" },
  fields: [
    { name: "title", type: "text", required: true },
    { name: "text", type: "textarea", required: true },
  ],
};
