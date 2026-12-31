import { env } from "cloudflare:workers";

import { inTheEu } from "@/modules/support/jurisdiction.server";

/** The one budget that every answer in the shop comes out of. */
export const theBudget = () =>
  inTheEu(env.ASSISTANT_BUDGET).getByName("budget");
