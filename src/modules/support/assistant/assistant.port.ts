/** One message of a Conversation, as the Assistant reads it. */
export interface AssistantTurn {
  author: "visitor" | "assistant" | "staff";
  text: string;
}

export type AnswerPart =
  | { type: "text"; delta: string }
  /** What one model call used. An answer can take several. */
  | { type: "usage"; inputTokens: number; outputTokens: number };

export interface Question {
  conversationId: string;
  /** Oldest first. The last one is what the visitor just asked. */
  turns: readonly AssistantTurn[];
  signal: AbortSignal;
}

/** Whatever answers in a Conversation when Staff don't: a model, or a fake in tests. */
export interface Assistant {
  answer: (question: Question) => AsyncIterable<AnswerPart>;
}
