import { RichText } from "@payloadcms/richtext-lexical/react";
import type { JSXConvertersFunction } from "@payloadcms/richtext-lexical/react";

import type { Imprint } from "@/payload-types";

const converters: JSXConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  link: ({ node, nodesToJSX }) => {
    const { newTab, url } = node.fields;

    return (
      <a
        className="article-link"
        href={url}
        rel={newTab ? "noopener noreferrer" : undefined}
        target={newTab ? "_blank" : undefined}
      >
        {nodesToJSX({ nodes: node.children })}
      </a>
    );
  },
});

/** A Legal Page's rich text, set like an Article's. Every Legal Page has the same content type. */
export function LegalBody({ content }: { content: Imprint["content"] }) {
  return (
    <RichText className="article-body" converters={converters} data={content} />
  );
}
