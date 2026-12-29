import type {
  GenerateDescription,
  GenerateImage,
  GenerateTitle,
  GenerateURL,
} from "@payloadcms/plugin-seo/types";
import { env } from "cloudflare:workers";
import type { BasePayload } from "payload";
import { z } from "zod";

import { relationId } from "@/lib/relations";
import { pieceSummary } from "@/modules/ecommerce/catalogue/piece-structured-data";
import { PIECE_FIELDS } from "@/modules/ecommerce/catalogue/piece-view";
import { pieceViews } from "@/modules/ecommerce/catalogue/piece-view.server";

import { isSeoCollection, pagePath } from "./page-paths";
import { metaDescription } from "./seo";
import { siteName } from "./site.server";

/** The longest description the plugin's own counter calls good. */
const GENERATED_DESCRIPTION = 150;

const image = z.union([z.string(), z.object({ id: z.string() })]).nullish();

// The form as Staff see it, so any of it can still be missing
const formDoc = z.object({
  title: z.string().nullish(),
  name: z.string().nullish(),
  slug: z.string().nullish(),
  description: z.string().nullish(),
  excerpt: z.string().nullish(),
  photos: z.array(image).nullish(),
  image,
  cover: image,
});

export const generateTitle: GenerateTitle = async ({ doc, req }) => {
  const { name, title } = formDoc.safeParse(doc).data ?? {};
  const own = title ?? name ?? "";

  return own === "" ? "" : `${own} · ${await siteName(req.payload)}`;
};

/** What the storefront says of a saved Piece without a description. */
async function savedPieceSummary(
  payload: BasePayload,
  id: string
): Promise<string> {
  const piece = await payload.findByID({
    collection: "pieces",
    id,
    select: PIECE_FIELDS,
    depth: 0,
    disableErrors: true,
    // Only Staff reach the plugin's endpoints, and a Draft needs a description too
    overrideAccess: true,
  });

  if (piece === null) {
    return "";
  }

  const [view] = await pieceViews(payload, [piece], {
    currency: "EUR",
    rate: 1,
  });

  return pieceSummary(view);
}

export const generateDescription: GenerateDescription = async ({
  collectionConfig,
  doc,
  id,
  req,
}) => {
  const { description, excerpt } = formDoc.safeParse(doc).data ?? {};
  let text = excerpt ?? description ?? "";

  // A Piece that was never saved has no ID yet
  const { data: savedId } = z.string().safeParse(id);

  if (
    text === "" &&
    collectionConfig?.slug === "pieces" &&
    savedId !== undefined
  ) {
    text = await savedPieceSummary(req.payload, savedId);
  }

  return metaDescription(text, GENERATED_DESCRIPTION);
};

/** A Piece's first photo, a Brand's image or an Article's cover. Empty when there is none. */
export const generateImage: GenerateImage = ({ doc }) => {
  const {
    cover,
    image: brandImage,
    photos,
  } = formDoc.safeParse(doc).data ?? {};

  return relationId(photos?.[0] ?? brandImage ?? cover) ?? "";
};

export const generateURL: GenerateURL = ({ collectionConfig, doc }) => {
  const { slug } = formDoc.safeParse(doc).data ?? {};
  const collection = collectionConfig?.slug;

  return slug === null ||
    slug === undefined ||
    slug === "" ||
    !isSeoCollection(collection)
    ? ""
    : new URL(pagePath(collection, slug), env.SHOP_URL).href;
};
