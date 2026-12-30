import type { Plugin } from "payload";

import { configKnowledgePlugin } from "./knowledge";
import { configNestedDocsPlugin } from "./nested-docs";
import { configSearchPlugin } from "./search";
import { configSeoPlugin } from "./seo";

export const plugins: Plugin[] = [
  configSearchPlugin(),
  configNestedDocsPlugin(),
  configSeoPlugin(),
  configKnowledgePlugin(),
];
