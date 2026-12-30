import type { CollectionConfig, Plugin } from "payload";

import {
  documentDeleted,
  documentSaved,
  legalPageSaved,
  nameChanged,
} from "@/modules/support/knowledge/knowledge.hook";
import {
  KNOWLEDGE_COLLECTIONS,
  NAMING_COLLECTIONS,
} from "@/modules/support/knowledge/knowledge.schema";
import { LEGAL_PAGES } from "@/modules/system/site/legal-pages";

function follow({ hooks, ...collection }: CollectionConfig): CollectionConfig {
  const indexed = KNOWLEDGE_COLLECTIONS.find(
    (slug) => slug === collection.slug
  );

  const naming = NAMING_COLLECTIONS.find((slug) => slug === collection.slug);

  return {
    ...collection,
    hooks: {
      ...hooks,
      afterChange: [
        ...(hooks?.afterChange ?? []),
        ...(indexed === undefined ? [] : [documentSaved(indexed)]),
        ...(naming === undefined ? [] : [nameChanged(naming)]),
      ],
      afterDelete: [
        ...(hooks?.afterDelete ?? []),
        ...(indexed === undefined ? [] : [documentDeleted(indexed)]),
      ],
    },
  };
}

/** Tells the Assistant's index about every save, so it follows what the shop publishes. */
export const configKnowledgePlugin =
  (): Plugin =>
  ({ collections = [], globals = [], ...config }) => ({
    ...config,
    collections: collections.map(follow),
    globals: globals.map(({ hooks, ...global }) =>
      LEGAL_PAGES.some(({ slug }) => slug === global.slug)
        ? {
            ...global,
            hooks: {
              ...hooks,
              afterChange: [...(hooks?.afterChange ?? []), legalPageSaved],
            },
          }
        : { ...global, ...(hooks !== undefined && { hooks }) }
    ),
  });
