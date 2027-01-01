import type { BasePayload } from "payload";

import { asSupport } from "@/modules/support/support.access";
import { AN_HOUR, keep } from "@/modules/system/kept-data/kept-data.server";

/** A field that was emptied counts as never filled in. */
const written = (text: string | null | undefined): string | null => {
  const trimmed = text?.trim() ?? "";

  return trimmed === "" ? null : trimmed;
};

export async function readChatSettings(payload: BasePayload) {
  const { alertEmail, assistant, enabled, greeting, guidance } =
    await payload.findGlobal({ slug: "chat-settings", ...asSupport });

  return {
    enabled,
    alertEmail: alertEmail ?? null,
    greeting: written(greeting),
    assistant,
    guidance: written(guidance),
  };
}

/** For showing the chat. Whatever decides if one may start reads the settings themselves. */
export const keptChatSettings = keep(
  { of: ["chat-settings"], atMost: AN_HOUR },
  readChatSettings
);
