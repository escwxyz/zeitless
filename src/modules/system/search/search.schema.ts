import { z } from "zod";

export const siteSearch = z.object({ query: z.string().max(200) });
