import type { Plugin } from "payload";

import { configSearchPlugin } from "./search";

export const plugins: Plugin[] = [configSearchPlugin()];
