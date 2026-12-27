import { nestedDocsPlugin } from "@payloadcms/plugin-nested-docs";
import { z } from "zod";

const withSlug = z.object({ slug: z.string() });

/**
 * Gives each collection a `parent` and the `breadcrumbs` leading to it, and rejects a parent that
 * sits under the document itself. Each breadcrumb is labelled with the collection's `useAsTitle`
 * and links to the page that lists what's in that category.
 */
export const configNestedDocsPlugin = () =>
  nestedDocsPlugin({
    collections: ["categories", "article-categories"],
    generateURL: (_docs, currentDoc, { slug: collection }) => {
      const { slug } = withSlug.parse(currentDoc);
      const page = collection === "article-categories" ? "/journal" : "/shop";

      return `${page}?category=${encodeURIComponent(slug)}`;
    },
  });
