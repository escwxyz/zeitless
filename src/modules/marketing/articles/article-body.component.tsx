import { RichText } from "@payloadcms/richtext-lexical/react";
import type { JSXConvertersFunction } from "@payloadcms/richtext-lexical/react";
import { Link } from "@tanstack/react-router";
import { useMemo } from "react";

import { relationId } from "@/lib/relations";

import {
  Callout,
  Photo,
  PieceMention,
  Pieces,
} from "./article-blocks.component";
import type {
  ArticleContent,
  ArticleNode,
  ArticleReferences,
} from "./article-content";

const convertersFor =
  ({
    links,
    photos,
    pieces,
  }: ArticleReferences): JSXConvertersFunction<ArticleNode> =>
  ({ defaultConverters }) => ({
    ...defaultConverters,
    link: ({ node, nodesToJSX }) => {
      const children = nodesToJSX({ nodes: node.children });
      const { doc, linkType, newTab, url } = node.fields;

      if (linkType === "internal") {
        const page = links[relationId(doc?.value) ?? ""];

        // Not public, or gone: the words stay, the link doesn't
        return page === undefined ? (
          children
        ) : (
          <Link
            className="article-link"
            params={{ slug: page.slug }}
            target={newTab ? "_blank" : undefined}
            to={page.to}
          >
            {children}
          </Link>
        );
      }

      return (
        <a
          className="article-link"
          href={url}
          rel={newTab ? "noopener noreferrer" : undefined}
          target={newTab ? "_blank" : undefined}
        >
          {children}
        </a>
      );
    },
    blocks: {
      pieces: ({ node }) => <Pieces block={node.fields} pieces={pieces} />,
      photo: ({ node }) => (
        <Photo
          block={node.fields}
          photo={photos[relationId(node.fields.image) ?? ""]}
        />
      ),
      callout: ({ node }) => <Callout block={node.fields} />,
    },
    inlineBlocks: {
      pieceMention: ({ node }) => (
        <PieceMention
          block={node.fields}
          piece={pieces[relationId(node.fields.piece) ?? ""]}
        />
      ),
    },
  });

/** An Article's rich text, with the Pieces, photos and pages it refers to filled in. */
export function ArticleBody({
  content,
  references,
}: {
  /** A previewed draft can still be without content. */
  content: ArticleContent | null | undefined;
  references: ArticleReferences;
}) {
  const converters = useMemo(() => convertersFor(references), [references]);

  return content === null || content === undefined ? null : (
    <RichText className="article-body" converters={converters} data={content} />
  );
}
