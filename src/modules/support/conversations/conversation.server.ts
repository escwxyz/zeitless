import { env } from "cloudflare:workers";

import { inTheEu } from "@/modules/support/jurisdiction.server";

/** A Conversation by its ID. */
export const conversationOf = (id: string) =>
  inTheEu(env.CONVERSATIONS).getByName(id);
