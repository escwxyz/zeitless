import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { HUMAN_CHECK_FAILED } from "@/modules/system/human-check/human-check";

import { visitorMessage, visitorPlace } from "./conversation.schema";

const loadChat = async () =>
  await Promise.all([
    import("./chat-request.server"),
    import("./conversation-access.server"),
    import("@/lib/payload.server").then(
      async ({ shopPayload }) => await shopPayload()
    ),
  ]);

/**
 * Whether this visitor has a Conversation to go on with. If they signed in since they started it,
 * it belongs to their Account from now on.
 */
export const resumeChat = createServerFn({ method: "POST" }).handler(
  async () => {
    const [{ currentVisitor }, { visitorConversation }, payload] =
      await loadChat();

    return (
      (await visitorConversation(payload, await currentVisitor())) !== null
    );
  }
);

/** Starts a Conversation with its first message. Resolves to an error to show, or `null`. */
export const startChat = createServerFn({ method: "POST" })
  .validator(
    z.object({
      token: z.string(),
      message: visitorMessage,
      place: visitorPlace,
    })
  )
  .handler(async ({ data: { message, place, token } }) => {
    const [
      [
        { currentNetwork, currentVisitor, holdChat },
        { startConversation },
        payload,
      ],
      { isHumanRequest },
      { readChatSettings },
    ] = await Promise.all([
      loadChat(),
      import("@/modules/system/human-check/request.server"),
      import("@/modules/support/settings/chat-settings.server"),
    ]);

    const { enabled } = await readChatSettings(payload);

    if (!enabled) {
      return "The chat is closed at the moment.";
    }

    if (!(await isHumanRequest(token, "chat"))) {
      return HUMAN_CHECK_FAILED;
    }

    const { account } = await currentVisitor();
    holdChat(
      await startConversation({
        account,
        message,
        network: currentNetwork(),
        place,
      })
    );

    return null;
  });

/** Opens the private link from an email in this browser. */
export const openChatLink = createServerFn({ method: "POST" })
  .validator(z.object({ token: z.string().max(100) }))
  .handler(async ({ data: { token } }) => {
    const [{ currentVisitor, holdChat }, { openLink }, payload] =
      await loadChat();

    const { account } = await currentVisitor();
    const outcome = await openLink(payload, token, account);

    if (outcome === "open") {
      holdChat(token);
    }

    return outcome;
  });
