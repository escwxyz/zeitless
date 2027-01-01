import type { Plugin } from "payload";

import { configKeptDataPlugin } from "./kept-data";
import { configKnowledgePlugin } from "./knowledge";
import { configNestedDocsPlugin } from "./nested-docs";
import { configSearchPlugin } from "./search";
import { configSeoPlugin } from "./seo";

export const plugins: Plugin[] = [
  // First, so the other plugins' hooks already find a changed Brand or Category changed
  configKeptDataPlugin(),
  configSearchPlugin(),
  configNestedDocsPlugin(),
  configSeoPlugin(),
  configKnowledgePlugin(),
];
