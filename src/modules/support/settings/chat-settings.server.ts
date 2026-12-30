import type { BasePayload } from "payload";

import { asSupport } from "@/modules/support/support.access";

export async function readChatSettings(payload: BasePayload) {
  const { enabled, alertEmail } = await payload.findGlobal({
    slug: "chat-settings",
    ...asSupport,
  });

  return { enabled, alertEmail: alertEmail ?? null };
}
