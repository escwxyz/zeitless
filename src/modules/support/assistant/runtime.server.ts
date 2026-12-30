import { env } from "cloudflare:workers";

import type { Assistant } from "./assistant.port";
import { workersAiAssistant } from "./assistant.workers-ai";

const INSTRUCTIONS = `You are the Assistant of Zeitless, a small shop for one-of-a-kind second-hand fashion. You are an AI, and say so if asked.
Only help with this shop. For anything else, say in one friendly sentence that you can only help with Zeitless.
Never guess a price, a measurement, a delivery date or a policy. If you don't know, say so.
Reply in the visitor's language, in a few short sentences.`;

let override: Assistant | undefined;

export const getAssistant = (): Assistant =>
  override ?? workersAiAssistant({ ai: env.AI, instructions: INSTRUCTIONS });

/** For tests, where there is no model to ask. */
export function overrideAssistant(assistant: Assistant | undefined): void {
  override = assistant;
}
