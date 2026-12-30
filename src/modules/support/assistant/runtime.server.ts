import type { Assistant } from "./assistant.port";

let override: Assistant | null = null;

/** Who answers before Staff do, or `null` while that is nobody. */
export const getAssistant = (): Assistant | null => override;

/** For tests, where there is no model to ask. */
export function overrideAssistant(assistant: Assistant | null): void {
  override = assistant;
}
