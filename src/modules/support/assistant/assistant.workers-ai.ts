import { chat, EventType, maxIterations } from "@tanstack/ai";
import type { AnyTool, ModelMessage } from "@tanstack/ai";
import { createCloudflareText } from "@tanstack/ai-cloudflare";

import type { AnswerPart, Assistant, AssistantTurn } from "./assistant.port";

// Has to be hosted on Workers AI: other providers are billed beyond the plan (ADR 0010)
const MODEL = "@cf/google/gemma-4-26b-a4b-it";

const MAX_MODEL_CALLS = 3;
const MAX_OUTPUT_TOKENS = 400;

/** The model only knows two sides, so it reads what Staff wrote as the shop's own words. */
const asModelMessage = ({ author, text }: AssistantTurn): ModelMessage => ({
  role: author === "visitor" ? "user" : "assistant",
  content: text,
});

/** Answers with a model on Workers AI, through AI Gateway. */
export const workersAiAssistant = ({
  ai,
  instructions,
  tools = [],
}: {
  ai: Ai;
  instructions: string;
  tools?: AnyTool[];
}): Assistant => ({
  async *answer({ conversationId, turns, signal }): AsyncGenerator<AnswerPart> {
    const abortController = new AbortController();

    signal.addEventListener(
      "abort",
      () => {
        abortController.abort();
      },
      {
        once: true,
      }
    );

    const usage: AnswerPart[] = [];

    const stream = chat({
      adapter: createCloudflareText(MODEL, {
        binding: ai,
        // Conversations are private, so the gateway keeps nothing of them
        gateway: { id: "default", collectLog: false },
      }),
      threadId: conversationId,
      messages: turns.map(asModelMessage),
      systemPrompts: [instructions],
      tools,
      agentLoopStrategy: maxIterations(MAX_MODEL_CALLS),
      modelOptions: {
        max_tokens: MAX_OUTPUT_TOKENS,
        // `reasoning: "off"` doesn't stop this model from thinking, which made answers take ten
        // times as long and use up their tokens
        chat_template_kwargs: { enable_thinking: false },
      },
      middleware: [
        {
          name: "usage",
          onUsage: (_context, { promptTokens, completionTokens }) => {
            usage.push({
              type: "usage",
              inputTokens: promptTokens,
              outputTokens: completionTokens,
            });
          },
        },
      ],
      abortController,
    });

    let messageId: string | undefined;

    for await (const chunk of stream) {
      yield* usage.splice(0);

      if (chunk.type === EventType.RUN_ERROR) {
        throw new Error(chunk.message);
      }

      if (chunk.type === EventType.TEXT_MESSAGE_CONTENT) {
        // What it says before and after using a tool are separate messages
        const isNext = messageId !== undefined && messageId !== chunk.messageId;
        ({ messageId } = chunk);
        yield {
          type: "text",
          delta: isNext ? `\n\n${chunk.delta}` : chunk.delta,
        };
      }
    }

    yield* usage.splice(0);
  },
});
