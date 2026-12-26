import type { Payload, PayloadRequest } from "payload";

import { relationId } from "@/lib/relations";
import type { ArticleNode } from "@/modules/marketing/articles/article-content";
import type { Article } from "@/payload-types";

const DAY_MS = 24 * 60 * 60 * 1000;

// Payload ignores a node's version, but its types still ask for one
const node = { version: 1 } as const;

const element = {
  ...node,
  direction: "ltr",
  format: "",
  indent: 0,
} as const;

export const text = (value: string): ArticleNode => ({
  ...node,
  type: "text",
  detail: 0,
  format: 0,
  mode: "normal",
  style: "",
  text: value,
});

export const paragraph = (...children: ArticleNode[]): ArticleNode => ({
  ...element,
  type: "paragraph",
  textFormat: 0,
  textStyle: "",
  children,
});

const heading = (value: string): ArticleNode => ({
  ...element,
  type: "heading",
  tag: "h2",
  children: [text(value)],
});

const bullets = (...items: string[]): ArticleNode => ({
  ...element,
  type: "list",
  listType: "bullet",
  start: 1,
  tag: "ul",
  children: items.map((item, index) => ({
    ...element,
    type: "listitem",
    value: index + 1,
    children: [text(item)],
  })),
});

export const mention = (piece: string, words: string): ArticleNode => ({
  ...node,
  type: "inlineBlock",
  fields: {
    id: crypto.randomUUID(),
    blockType: "pieceMention",
    piece,
    text: words,
  },
});

export const piecesBlock = (pieces: string[], title?: string): ArticleNode => ({
  ...node,
  type: "block",
  format: "",
  fields: {
    id: crypto.randomUUID(),
    blockType: "pieces",
    heading: title,
    pieces,
  },
});

export const photo = (
  image: string,
  { caption, wide = false }: { caption?: string; wide?: boolean } = {}
): ArticleNode => ({
  ...node,
  type: "block",
  format: "",
  fields: {
    id: crypto.randomUUID(),
    blockType: "photo",
    image,
    caption,
    wide,
  },
});

const callout = (title: string, body: string): ArticleNode => ({
  ...node,
  type: "block",
  format: "",
  fields: {
    id: crypto.randomUUID(),
    blockType: "callout",
    title,
    text: body,
  },
});

export const pageLink = (
  relationTo: "articles" | "drops" | "pieces",
  value: string,
  words: string
): ArticleNode => ({
  ...element,
  type: "link",
  id: crypto.randomUUID(),
  fields: { linkType: "internal", newTab: false, doc: { relationTo, value } },
  children: [text(words)],
});

export const articleContent = (
  ...children: ArticleNode[]
): Article["content"] => ({
  root: { ...element, type: "root", children },
});

/** Two Articles that between them use every block, mentioning Pieces in different states. */
export async function seedArticles(
  payload: Payload,
  dropIds: ReadonlyMap<string, string>,
  now: number,
  req?: PayloadRequest
) {
  const options = { overrideAccess: true, req } as const;

  const { docs } = await payload.find({
    collection: "pieces",
    select: { slug: true, photos: true },
    depth: 0,
    pagination: false,
    ...options,
  });

  const piece = (slug: string) => {
    const found = docs.find((doc) => doc.slug === slug);

    const [first, second] = (found?.photos ?? []).flatMap(
      (image) => relationId(image) ?? []
    );

    if (found === undefined || first === undefined || second === undefined) {
      throw new Error(`Missing seeded Piece ${slug} or its photos`);
    }

    return { id: found.id, first, second };
  };

  const shell = piece("northwall-3l-mountain-shell");
  const guide = piece("amw-alpine-guide-shell");
  const fleece = piece("amw-grid-fleece-half-zip");
  const trousers = piece("kessel-double-knee-cargo");
  const anorak = piece("otto-werk-cream-anorak");
  const drop = dropIds.get("cold-front");

  if (drop === undefined) {
    throw new Error("Missing seeded Drop cold-front");
  }

  const [care, sizing] = await Promise.all(
    [
      { name: "Care", slug: "care" },
      { name: "Sizing", slug: "sizing" },
    ].map(
      async (data) =>
        await payload.create({
          collection: "article-categories",
          data,
          ...options,
        })
    )
  );

  const measuring = await payload.create({
    collection: "articles",
    data: {
      _status: "published",
      title: "Measure once, buy once",
      slug: "measure-once-buy-once",
      excerpt:
        "A Size Label tells you what the brand intended. A tape measure tells you what will fit.",
      category: sizing.id,
      cover: trousers.first,
      publishedAt: new Date(now - 12 * DAY_MS).toISOString(),
      content: articleContent(
        paragraph(
          text(
            "Every Piece is measured flat, in centimetres. To compare, take something you already own and like the fit of, and lay it down the same way."
          )
        ),
        heading("Trousers"),
        paragraph(
          text(
            "Fasten the waist, smooth it out and measure straight across. On "
          ),
          mention(trousers.id, "these double-knee trousers"),
          text(
            ", the rise matters as much as the waist: it decides where they sit."
          )
        ),
        callout(
          "Measure flat",
          "Don't stretch the fabric.\nDon't double the number."
        ),
        piecesBlock([trousers.id, fleece.id], "Practise on these")
      ),
    },
    ...options,
  });

  await payload.create({
    collection: "articles",
    data: {
      _status: "published",
      title: "How to wash a hardshell",
      slug: "how-to-wash-a-hardshell",
      excerpt:
        "Dirt does more harm to a waterproof shell than washing does. Here is how we clean ours before listing them.",
      category: care.id,
      cover: shell.first,
      publishedAt: new Date(now - 3 * DAY_MS).toISOString(),
      content: articleContent(
        paragraph(
          text(
            "A shell that wets out isn't always worn out. Often its face fabric is simply dirty. We washed "
          ),
          mention(shell.id, "this mountain shell"),
          text(" twice before photographing it, and did the same for "),
          mention(anorak.id, "a cream anorak"),
          text(" that has since found its owner.")
        ),
        heading("Before you start"),
        bullets(
          "Read the care label. It overrules everything here.",
          "Close every zip and loosen the drawcords.",
          "Rinse detergent residue out of the machine's drawer."
        ),
        callout(
          "Skip the softener",
          "Fabric softener leaves a film that stops the face fabric from shedding water."
        ),
        photo(shell.second, {
          caption: "Check the seam tape from the inside before washing.",
        }),
        heading("Shells in the catalogue"),
        piecesBlock([shell.id, guide.id, fleece.id, anorak.id]),
        paragraph(
          text("More insulated and hardshell Pieces are coming in "),
          pageLink("drops", drop, "our next Drop"),
          text(". Not sure about your size? Read "),
          pageLink("articles", measuring.id, "how we measure"),
          text(" first.")
        )
      ),
    },
    ...options,
  });
}
