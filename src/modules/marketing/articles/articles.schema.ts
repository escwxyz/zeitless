import { z } from "zod";

import { flagParam, pageParam } from "@/lib/search-params";

export const journalSearch = z.object({
  page: pageParam,
  category: z.string().optional().catch(undefined),
});

export type JournalSearch = z.infer<typeof journalSearch>;

export const articleSearch = z.object({
  /** Shows Staff the latest draft. Ignored for everyone else. */
  preview: flagParam,
});
