import { z } from "zod";

// The router reads search params from the URL as strings (see `payloadParseSearch` in
// `router.tsx`), while links and server functions pass them already parsed. These accept both, and
// drop a value that makes no sense, so the page still opens.

export const pageParam = z.coerce
  .number()
  .int()
  .positive()
  .optional()
  .catch(undefined);

export const flagParam = z
  .union([z.boolean(), z.stringbool()])
  .optional()
  .catch(undefined);
