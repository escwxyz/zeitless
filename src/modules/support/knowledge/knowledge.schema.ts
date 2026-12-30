import { z } from "zod";

/** What the Assistant can search. Legal Pages go by their slug instead of an ID. */
export const KNOWLEDGE_COLLECTIONS = [
  "pieces",
  "articles",
  "brands",
  "faqs",
  "legal-pages",
] as const;

export type KnowledgeCollection = (typeof KNOWLEDGE_COLLECTIONS)[number];

/** What a Piece's text names, so a new name changes the text of its Pieces. */
export const NAMING_COLLECTIONS = ["brands", "categories", "styles"] as const;

export type NamingCollection = (typeof NAMING_COLLECTIONS)[number];

export const documentRef = z.object({
  collection: z.enum(KNOWLEDGE_COLLECTIONS),
  id: z.string().min(1),
});

export type DocumentRef = z.infer<typeof documentRef>;

/**
 * What the index's Queue carries: what to look at, never what it says. The consumer reads the
 * document as it is by then, so it doesn't matter how often or in what order messages arrive.
 */
export const knowledgeMessage = z.discriminatedUnion("kind", [
  documentRef.extend({
    kind: z.literal("document"),
    /** Whether something a Piece names got another name, which `search` doesn't notice. */
    renamed: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal("renamed"),
    collection: z.enum(NAMING_COLLECTIONS),
    id: z.string().min(1),
  }),
  /** Compares everything with the index. */
  z.object({ kind: z.literal("check") }),
]);

export type KnowledgeMessage = z.infer<typeof knowledgeMessage>;

const SEPARATOR = ":";

export const documentKey = ({ collection, id }: DocumentRef): string =>
  [collection, id].join(SEPARATOR);

export const passageId = (ref: DocumentRef, position: number): string =>
  [documentKey(ref), position].join(SEPARATOR);

const passageParts = z.tuple([
  documentRef.shape.collection,
  documentRef.shape.id,
  z.coerce.number().int().min(0),
]);

/** The document a passage is from and its position there, or `null` for an ID that isn't one. */
export function parsePassageId(passage: string) {
  const { data } = passageParts.safeParse(passage.split(SEPARATOR));

  if (data === undefined) {
    return null;
  }

  const [collection, id, position] = data;

  return { ref: { collection, id }, position };
}
