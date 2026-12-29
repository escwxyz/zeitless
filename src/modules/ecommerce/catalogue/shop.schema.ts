import { z } from "zod";

import { catalogueFilters } from "./catalogue.schema";

export const shopSearch = catalogueFilters.extend({
  view: z
    .enum(["gallery", "editorial", "index", "sheet", "line"])
    .optional()
    .catch(undefined),
  at: z.string().optional().catch(undefined),
});
