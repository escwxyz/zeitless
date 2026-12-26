import type { Plugin } from "payload";

import { configNestedDocsPlugin } from "./nested-docs";
import { configSearchPlugin } from "./search";

export const plugins: Plugin[] = [
  configSearchPlugin(),
  configNestedDocsPlugin(),
];
