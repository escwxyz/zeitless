import { env } from "cloudflare:workers";

// `vp dev`, `vp preview` and tests run on a workerd that knows no jurisdictions
const NO_JURISDICTIONS = "not implemented in workerd";

/** Any other error is thrown, so a Conversation never silently ends up outside the EU. */
function inTheEu() {
  try {
    return env.CONVERSATIONS.jurisdiction("eu");
  } catch (error) {
    if (error instanceof Error && error.message.includes(NO_JURISDICTIONS)) {
      return env.CONVERSATIONS;
    }

    throw error;
  }
}

/** A Conversation by its ID. It stays in the EU, like the rest of the shop's data. */
export const conversationOf = (id: string) => inTheEu().getByName(id);
