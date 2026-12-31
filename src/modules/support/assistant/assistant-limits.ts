/** What an answer uses of the plan's allowance (ADR 0010). */
export interface Spent {
  neurons: number;
  /** Queries to Vectorize, which has an allowance of its own. */
  searches: number;
}

/**
 * Has to be hosted on Workers AI: other providers are billed beyond the plan (ADR 0010). Another
 * model has other prices, so change both together.
 */
export const MODEL = "@cf/google/gemma-4-26b-a4b-it";

const INPUT_NEURONS = 9091 / 1_000_000;
const OUTPUT_NEURONS = 27_273 / 1_000_000;

/** Embedding the longest query, rounded up. */
const SEARCH_NEURONS = 0.25;

/** The most the model reads in one call, with everything that is sent: also the tools it can use. */
export const MAX_INPUT_TOKENS = 6000;
export const MAX_OUTPUT_TOKENS = 400;

/** How many times the model is asked for one answer: twice it may look things up, then it writes. */
export const MAX_MODEL_CALLS = 3;

export const MAX_SEARCHES = 3;
export const MAX_QUERY_LENGTH = 200;

/** How the input of one call is shared out. The rest is left to the instructions and the tools. */
export const ROOM = {
  history: 800,
  /** Of those, for what comes with each message besides its text. */
  message: 12,
  lookups: 1100,
  /** Of those, for a single one. */
  lookup: 900,
  /** For what is known of one Piece before it is looked up. */
  piece: 250,
} as const;

/** About 330 tokens, sent with every call. */
export const MAX_GUIDANCE_LENGTH = 1000;

export const callNeurons = (inputTokens: number, outputTokens: number) =>
  inputTokens * INPUT_NEURONS + outputTokens * OUTPUT_NEURONS;

export const searchNeurons = (searches: number) => searches * SEARCH_NEURONS;

/** The most the model can use for one answer. */
export const MAX_MODEL_NEURONS =
  MAX_MODEL_CALLS * callNeurons(MAX_INPUT_TOKENS, MAX_OUTPUT_TOKENS);

/** The most one answer can use, which is set aside before it starts. */
export const MAX_ANSWER: Spent = {
  neurons: MAX_MODEL_NEURONS + searchNeurons(MAX_SEARCHES),
  searches: MAX_SEARCHES,
};

/** What the whole shop may use in a day. The plan includes 10,000 Neurons and some 1,600 searches. */
export const DAILY: Spent = { neurons: 8000, searches: 1500 };

/** Answers a day for one Account, or for one Conversation without an Account. */
export const ANSWERS_PER_VISITOR = 15;

/** Answers a day for everyone on one internet connection, as cookies are easily deleted. */
export const ANSWERS_PER_NETWORK = 30;

const encoder = new TextEncoder();

/** English takes about four bytes a token and Chinese about four too, so this errs on the safe side. */
const BYTES_PER_TOKEN = 3;

/** About how many tokens a text takes. There is no exact way without the model's tokenizer. */
export const estimateTokens = (text: string) =>
  Math.ceil(encoder.encode(text).length / BYTES_PER_TOKEN);

/** The most one request to the model can use, by all that is sent. */
export const requestNeurons = (request: string) =>
  callNeurons(estimateTokens(request), MAX_OUTPUT_TOKENS);

/** The beginning of a text, as far as it fits. */
export function clip(text: string, tokens: number): string {
  const { read } = encoder.encodeInto(
    text,
    new Uint8Array(Math.max(0, tokens) * BYTES_PER_TOKEN)
  );

  return read === text.length ? text : `${text.slice(0, read)}…`;
}
