import { env } from "cloudflare:workers";
import type { BasePayload } from "payload";

import { knowledgeIndex } from "@/modules/support/knowledge/runtime.server";
import { readChatSettings } from "@/modules/support/settings/chat-settings.server";

import type { Assistant } from "./assistant.port";

let override: Assistant | null = null;

/**
 * Whether the Assistant answers, or messages go to Staff right away. `vp dev` has none, as Workers AI
 * has no local version.
 */
export const isSwitchedOn = ({ assistant }: { assistant: boolean }): boolean =>
  assistant && (override !== null || import.meta.env.PROD);

export async function isAssistantOn(payload: BasePayload): Promise<boolean> {
  return isSwitchedOn(await readChatSettings(payload));
}

/** Who answers before Staff do, or `null` while that is nobody. */
export async function getAssistant(
  payload: BasePayload
): Promise<Assistant | null> {
  const settings = await readChatSettings(payload);

  if (!isSwitchedOn(settings)) {
    return null;
  }

  if (override !== null) {
    return override;
  }

  const { shopAssistant } = await import("./shop-assistant.server");

  return shopAssistant({
    ai: env.AI,
    db: env.DATABASE,
    guidance: settings.guidance,
    index: knowledgeIndex(),
    payload,
  });
}

/** For tests, where there is no model to ask. */
export function overrideAssistant(assistant: Assistant | null): void {
  override = assistant;
}
