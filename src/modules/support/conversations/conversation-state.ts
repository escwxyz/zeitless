import { DAY_MS, MINUTE_MS } from "@/lib/clock";

import type {
  ConversationStatus,
  StaffMember,
  VisitorPlace,
} from "./conversation.schema";

/** How long a visitor waits for a person before Staff are reminded. */
export const LATE_AFTER_MS = 5 * MINUTE_MS;

/** How long a reply waits to be seen before it is emailed. */
export const EMAIL_AFTER_MS = 2 * MINUTE_MS;

/** How long a Conversation is kept after its last message. */
export const KEPT_FOR_MS = 90 * DAY_MS;

export interface AccountHolder {
  id: string;
  email: string;
  name: string;
}

/** Everything about a Conversation but its messages. Times are in milliseconds. */
export interface ConversationState {
  id: string;
  /** Opens the Conversation for whoever has it, until it belongs to an Account. */
  token: string;
  status: ConversationStatus;
  staff: StaffMember | null;
  account: AccountHolder | null;
  /** Typed by the visitor, so it proves nothing about who they are. */
  email: string | null;
  /** Where they last wrote from. */
  place: VisitorPlace;
  /** Whether the Assistant was switched on when last checked. */
  hasAssistant: boolean;
  /** What the Assistant's budget last said about this visitor, which only holds for that day. */
  allowance: {
    day: string;
    left: number;
    limit: "visitor" | "shop" | null;
  } | null;
  /** Since when the visitor has been waiting for a person to answer. */
  waitingSince: number | null;
  someoneThere: boolean;
  late: boolean;
  /** Whether Staff were emailed about the current wait. */
  alerted: boolean;
  lastMessageAt: number;
  /** The position of the last message that the Assistant or Staff replied to. */
  read: number;
  /** The positions of the last message the visitor has seen, and of the last one emailed. */
  seen: number;
  emailed: number;
  emailAt: number | null;
  /** When to write the summary to D1 again, after that failed. */
  saveAt: number | null;
}

export const newConversation = (
  id: string,
  token: string,
  account: AccountHolder | null,
  place: VisitorPlace,
  now: number
): ConversationState => ({
  id,
  token,
  status: "assistant",
  staff: null,
  account,
  email: null,
  place,
  hasAssistant: false,
  allowance: null,
  waitingSince: null,
  someoneThere: false,
  late: false,
  alerted: false,
  lastMessageAt: now,
  read: 0,
  seen: 0,
  emailed: 0,
  emailAt: null,
  saveAt: null,
});

/** The visitor isn't waiting for a person, or not any more. */
export const NOT_WAITING = {
  waitingSince: null,
  late: false,
  alerted: false,
} satisfies Partial<ConversationState>;

/** When the visitor has waited too long, unless Staff were reminded already. */
export const lateAt = ({ late, waitingSince }: ConversationState) =>
  late || waitingSince === null ? null : waitingSince + LATE_AFTER_MS;

export const deleteAt = ({ lastMessageAt }: ConversationState) =>
  lastMessageAt + KEPT_FOR_MS;

/** When the Conversation next has something to do on its own. */
export const nextAlarm = (state: ConversationState): number =>
  Math.min(
    ...[lateAt(state), state.emailAt, state.saveAt, deleteAt(state)].filter(
      (at) => at !== null
    )
  );

/** Where a reply goes once the visitor has left. */
export const replyAddress = ({ account, email }: ConversationState) =>
  account?.email ?? email;
