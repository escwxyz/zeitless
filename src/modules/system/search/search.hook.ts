import type { BeforeSync } from "@payloadcms/plugin-search/types";
import type { BasePayload, PayloadRequest } from "payload";
import { z } from "zod";

import { relationId } from "@/lib/relations";

import { searchText } from "./search-text";

const related = z.union([z.string(), z.object({ id: z.string() })]);

const indexedPiece = z.object({
  title: z.string(),
  era: z.string().nullish(),
  brands: z.array(related).nullish(),
  category: related.nullish(),
  styles: z.array(related).nullish(),
});

const indexedBrand = z.object({ name: z.string() });

const indexedFaq = z.object({ question: z.string(), answer: z.string() });

const indexedArticle = z.object({ title: z.string(), excerpt: z.string() });

async function names(
  payload: BasePayload,
  req: PayloadRequest | undefined,
  collection: "brands" | "categories" | "styles",
  values: readonly (z.infer<typeof related> | null | undefined)[]
): Promise<string[]> {
  const ids = values.flatMap((value) => relationId(value) ?? []);

  if (ids.length === 0) {
    return [];
  }

  const { docs } = await payload.find({
    collection,
    where: { id: { in: ids } },
    select: { name: true },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    ...(req !== undefined && { req }),
  });

  return docs.map(({ name }) => name);
}

/** The words a Piece is found by. */
export async function pieceKeywords(
  payload: BasePayload,
  piece: z.infer<typeof indexedPiece>,
  req?: PayloadRequest
): Promise<string> {
  const [brands, categories, styles] = await Promise.all([
    names(payload, req, "brands", piece.brands ?? []),
    names(payload, req, "categories", [piece.category]),
    names(payload, req, "styles", piece.styles ?? []),
  ]);

  return searchText(
    [piece.title, ...brands, ...categories, ...styles, piece.era ?? ""].join(
      " "
    )
  );
}

/** What Staff see a result as in the admin, and the text it is found by. */
export const describeForSearch: BeforeSync = async ({
  collectionSlug,
  originalDoc,
  payload,
  req,
  searchDoc,
}) => {
  const described = (title: string, ...parts: string[]) => ({
    ...searchDoc,
    title,
    keywords: searchText([title, ...parts].join(" ")),
  });

  if (collectionSlug === "brands") {
    return described(indexedBrand.parse(originalDoc).name);
  }

  if (collectionSlug === "articles") {
    const { title, excerpt } = indexedArticle.parse(originalDoc);

    return described(title, excerpt);
  }

  if (collectionSlug === "faqs") {
    const { question, answer } = indexedFaq.parse(originalDoc);

    return described(question, answer);
  }

  const piece = indexedPiece.parse(originalDoc);

  return {
    ...searchDoc,
    title: piece.title,
    keywords: await pieceKeywords(payload, piece, req),
  };
};
