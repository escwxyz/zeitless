import type { RichTextNodes } from "@payloadcms/richtext-lexical";

import { relationId } from "@/lib/relations";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import type { Article } from "@/payload-types";

export type ArticleContent = Article["content"];

export type ArticleNode = RichTextNodes<ArticleContent>;

export interface ArticlePhoto {
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
}

/** A page of the shop an Article's text links to. */
export interface LinkedPage {
  to: "/journal/$slug" | "/drops/$slug" | "/pieces/$slug";
  slug: string;
}

/**
 * What an Article's content refers to, by ID, as Customers may see it now. The content holds only
 * IDs; anything missing here is not public (or gone) and is left out of the page.
 */
export interface ArticleReferences {
  pieces: Record<string, PieceView>;
  photos: Record<string, ArticlePhoto>;
  links: Record<string, LinkedPage>;
}

interface ReferencedIds {
  pieces: Set<string>;
  images: Set<string>;
  articles: Set<string>;
  drops: Set<string>;
}

function add(found: Set<string>, value: Parameters<typeof relationId>[0]) {
  const id = relationId(value);

  if (id !== undefined) {
    found.add(id);
  }
}

function collect(nodes: readonly ArticleNode[], ids: ReferencedIds) {
  for (const node of nodes) {
    if (node.type === "block") {
      if (node.fields.blockType === "pieces") {
        for (const piece of node.fields.pieces) {
          add(ids.pieces, piece);
        }
      } else if (node.fields.blockType === "photo") {
        add(ids.images, node.fields.image);
      }
    } else if (node.type === "inlineBlock") {
      add(ids.pieces, node.fields.piece);
    } else if (node.type === "link" && node.fields.linkType === "internal") {
      const relationTo = node.fields.doc?.relationTo;

      if (
        relationTo === "pieces" ||
        relationTo === "articles" ||
        relationTo === "drops"
      ) {
        add(ids[relationTo], node.fields.doc?.value);
      }
    }

    if ("children" in node) {
      collect(node.children, ids);
    }
  }
}

/**
 * The IDs of everything an Article's content refers to, however deeply nested. A draft can still
 * be without content.
 */
export function referencedIds(content: ArticleContent | null | undefined) {
  const ids: ReferencedIds = {
    pieces: new Set(),
    images: new Set(),
    articles: new Set(),
    drops: new Set(),
  };

  collect(content?.root.children ?? [], ids);

  return {
    pieces: [...ids.pieces],
    images: [...ids.images],
    articles: [...ids.articles],
    drops: [...ids.drops],
  };
}
