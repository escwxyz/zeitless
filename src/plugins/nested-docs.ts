import { nestedDocsPlugin } from "@payloadcms/plugin-nested-docs";

/**
 * Gives each collection a `parent` and the `breadcrumbs` leading to it, and rejects a parent that
 * sits under the document itself.
 */
export const configNestedDocsPlugin = () =>
  nestedDocsPlugin({ collections: ["categories", "article-categories"] });
