import { chat, EventType, maxIterations } from "@tanstack/ai";
import type { AnyTool, ModelMessage } from "@tanstack/ai";
import { createCloudflareText } from "@tanstack/ai-cloudflare";
import { z } from "zod";

import { RAW_RESPONSE } from "@/modules/support/workers-ai";

import {
  callNeurons,
  MAX_MODEL_CALLS,
  MAX_MODEL_NEURONS,
  MAX_OUTPUT_TOKENS,
  MODEL,
  requestNeurons,
} from "./assistant-limits";
import { ANSWER_NOW } from "./instructions";

/** The Assistant's own in AI Gateway, which logs nothing (README). */
const GATEWAY = "zeitless";

/** A model that doesn't answer in this time won't, and the visitor waits for it. */
const TIMEOUT_MS = 30_000;

type ModelInput = AiModels[typeof MODEL]["inputs"];

/** The part of the Workers AI binding that is needed, so tests can stand in for it. */
export interface ModelRunner {
  run: (
    model: typeof MODEL,
    input: ModelInput,
    options: {
      returnRawResponse: true;
      gateway: GatewayOptions;
      signal: AbortSignal | undefined;
    }
  ) => Promise<Response>;
}

const chatRequest = z.looseObject({ messages: z.array(z.looseObject({})) });

/** What TanStack AI would send to an OpenAI-compatible API. Only its kind is checked. */
const requestBody = z
  .string()
  .transform((body, context) => {
    const { data } = chatRequest.safeParse(JSON.parse(body));

    if (data === undefined) {
      context.addIssue("There are no messages to send");

      return z.NEVER;
    }

    const { model: _model, ...input } = data;

    return input;
  })
  .pipe(z.custom<ModelInput>());

/**
 * Sends requests through the binding and counts them, also those TanStack AI repeats by itself after
 * an error. It lets no more through than were set aside for an answer.
 */
function meteredModel(ai: ModelRunner, onNeurons: (neurons: number) => void) {
  let used = 0;
  /** The most each request can have cost whose usage isn't known, the last one at the end. */
  const unknown: number[] = [];

  const total = () => unknown.reduce((sum, most) => sum + most, used);

  /** Replaces the most the last request can have cost by what it did. */
  const settle = (neurons: number) => {
    used += neurons;
    unknown.pop();
    onNeurons(total());
  };

  return {
    fetch: async (
      _url: Parameters<typeof fetch>[0],
      init?: RequestInit
    ): Promise<Response> => {
      const input = requestBody.parse(init?.body);
      const most = requestNeurons(JSON.stringify(input));

      if (total() + most > MAX_MODEL_NEURONS) {
        throw new Error("The answer has used up what was set aside for it");
      }

      unknown.push(most);
      onNeurons(total());

      const response = await ai.run(MODEL, input, {
        ...RAW_RESPONSE,
        // Stops the model too, not only the reading of its answer
        signal: init?.signal ?? undefined,
        // Conversations are private, so the gateway keeps nothing of them
        gateway: { id: GATEWAY, collectLog: false, skipCache: true },
      });

      // Turned away before it reached the model, such as for too many requests at once
      if (response.status >= 400 && response.status < 500) {
        settle(0);
      }

      return response;
    },

    settle,
  };
}

export interface ModelQuestion {
  conversationId: string;
  instructions: string;
  messages: ModelMessage[];
  tools: AnyTool[];
  signal: AbortSignal;
  /** Hears the most Neurons the model can have used so far. */
  onNeurons: (neurons: number) => void;
}

/**
 * Asks the Assistant's model on Workers AI, through AI Gateway.
 *
 * @yields {string} The answer, piece by piece.
 */
export async function* askModel(
  ai: ModelRunner,
  {
    conversationId,
    instructions,
    messages,
    onNeurons,
    signal,
    tools,
  }: ModelQuestion
): AsyncGenerator<string> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const over = AbortSignal.any([signal, timeout]);
  const abortController = new AbortController();

  over.addEventListener(
    "abort",
    () => {
      abortController.abort();
    },
    { once: true }
  );

  const model = meteredModel(ai, onNeurons);

  const stream = chat({
    adapter: createCloudflareText(MODEL, {
      // The binding needs neither, but only the options for the REST API include these two
      accountId: "binding",
      apiKey: "binding",
      fetch: model.fetch,
      maxRetries: 1,
    }),
    threadId: conversationId,
    messages,
    systemPrompts: [instructions],
    tools,
    agentLoopStrategy: maxIterations(MAX_MODEL_CALLS),
    modelOptions: {
      max_tokens: MAX_OUTPUT_TOKENS,
      // Facts matter more than variety
      temperature: 0.2,
      // `reasoning: "off"` doesn't stop this model from thinking, which made answers take ten
      // times as long and use up their tokens
      chat_template_kwargs: { enable_thinking: false },
    },
    middleware: [
      {
        name: "limits",
        // It has looked up enough, so now it has to write the answer. Forbidding tools isn't enough:
        // it sometimes tries one anyway and then says nothing.
        onConfig: ({ iteration, phase }, { messages: soFar }) =>
          phase === "beforeModel" && iteration >= MAX_MODEL_CALLS - 1
            ? {
                toolChoice: "none",
                providerMessages: [
                  ...soFar,
                  { role: "user", content: ANSWER_NOW },
                ],
              }
            : undefined,
        onUsage: (_context, { completionTokens, promptTokens }) => {
          model.settle(callNeurons(promptTokens, completionTokens));
        },
      },
    ],
    abortController,
  });

  let messageId: string | undefined;

  for await (const chunk of stream) {
    if (chunk.type === EventType.RUN_ERROR) {
      throw new Error(chunk.message);
    }

    if (chunk.type === EventType.TEXT_MESSAGE_CONTENT) {
      // What it says before and after using a tool are separate messages
      const isNext = messageId !== undefined && messageId !== chunk.messageId;
      ({ messageId } = chunk);
      yield isNext ? `\n\n${chunk.delta}` : chunk.delta;
    }
  }

  if (timeout.aborted) {
    throw new Error("The model took too long to answer");
  }
}
