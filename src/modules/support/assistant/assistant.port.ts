import type { VisitorPlace } from "@/modules/support/conversations/conversation.schema";

import type { Spent } from "./assistant-limits";

/** One message of a Conversation, as the Assistant reads it. */
export interface AssistantTurn {
  author: "visitor" | "assistant" | "staff";
  text: string;
}

export interface Question {
  conversationId: string;
  /** Oldest first. The last one is what the visitor just asked. */
  turns: readonly AssistantTurn[];
  /** Whose Orders it may read. From the visitor's session, never from what they write. */
  accountId: string | null;
  place: VisitorPlace;
  signal: AbortSignal;
  /** Hears the most the answer can have cost so far, which an answer cut short is charged. */
  onSpent: (spent: Spent) => void;
  /** Hears what the Assistant looks up, in words for Staff. */
  onLookup: (lookup: string) => void;
}

/** Whatever answers in a Conversation when Staff don't: a model, or a fake in tests. */
export interface Assistant {
  /** The answer, piece by piece. */
  answer: (question: Question) => AsyncIterable<string>;
}
