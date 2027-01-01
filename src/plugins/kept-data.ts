import type { CollectionConfig, GlobalConfig, Plugin } from "payload";

import { DataVersions } from "@/modules/system/kept-data/data-versions.global";
import { raiseVersion } from "@/modules/system/kept-data/data-versions.hook";
import {
  collectionKind,
  globalKind,
} from "@/modules/system/kept-data/kept-kinds";

function followCollection(collection: CollectionConfig): CollectionConfig {
  const kind = collectionKind(collection.slug);

  if (kind === undefined) {
    return collection;
  }

  const { hooks } = collection;

  return {
    ...collection,
    hooks: {
      ...hooks,
      afterChange: [...(hooks?.afterChange ?? []), raiseVersion(kind)],
      afterDelete: [...(hooks?.afterDelete ?? []), raiseVersion(kind)],
    },
  };
}

function followGlobal(global: GlobalConfig): GlobalConfig {
  const kind = globalKind(global.slug);

  if (kind === undefined) {
    return global;
  }

  const { hooks } = global;

  return {
    ...global,
    hooks: {
      ...hooks,
      afterChange: [...(hooks?.afterChange ?? []), raiseVersion(kind)],
    },
  };
}

/** Lets the storefront know when data it keeps in memory has changed. */
export const configKeptDataPlugin =
  (): Plugin =>
  ({ collections = [], globals = [], ...config }) => ({
    ...config,
    collections: collections.map(followCollection),
    globals: [...globals.map(followGlobal), DataVersions],
  });
