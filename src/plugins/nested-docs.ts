import { nestedDocsPlugin } from "@payloadcms/plugin-nested-docs";
import { z } from "zod";

const withSlug = z.object({ slug: z.string().min(1) });

/**
 * Gives each collection a `parent` and the `breadcrumbs` leading to it, and rejects a parent that
 * sits under the document itself. Each breadcrumb is labelled with the collection's `useAsTitle`
 * and links to the page that lists what's in that category.
 */
export const configNestedDocsPlugin = () =>
  nestedDocsPlugin({
    collections: ["categories", "article-categories"],
    generateURL: (_docs, currentDoc, { slug: collection }) => {
      const page = collection === "article-categories" ? "/journal" : "/shop";
      const { data } = withSlug.safeParse(currentDoc);

      // Payload generates an empty slug only after this runs. The plugin saves a new document a
      // second time, by then with its slug, which completes the link.
      return data ? `${page}?category=${encodeURIComponent(data.slug)}` : page;
    },
  });
