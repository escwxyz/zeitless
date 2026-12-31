import { z } from "zod";

import { CURRENCIES } from "@/modules/ecommerce/pricing/currencies";
import { isCountryCode } from "@/modules/ecommerce/shipping/countries";
import { withoutPrivateParts } from "@/modules/system/analytics/private-urls";

/** The longest message a visitor can send, which bounds what one costs to answer. */
export const MAX_MESSAGE_LENGTH = 1000;

export const MAX_REPLY_LENGTH = 4000;

/** What the visitor's button for a person says, which the Assistant tells them to press. */
export const ASK_FOR_STAFF = "Talk to a person";

/** Who answers: the Assistant, a person who is still to come, or the person who took over. */
export const CONVERSATION_STATUSES = [
  "assistant",
  "waiting",
  "staff",
  "closed",
] as const;

export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

const status = z.enum(CONVERSATION_STATUSES);

/** Where a visitor writes from. Their browser says so, so nothing may depend on it being true. */
export const visitorPlace = z.object({
  /** The page, as Staff may see it. An Order's private link stays private. */
  page: z.string().max(500).startsWith("/").transform(withoutPrivateParts),
  /** The currency they see Prices in. */
  currency: z.enum(CURRENCIES),
  /** Where they want Orders shipped, if known. */
  country: z.string().refine(isCountryCode).nullable(),
});

export type VisitorPlace = z.infer<typeof visitorPlace>;

export const visitorMessage = z.object({
  id: z.string().min(1).max(100),
  text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
});

export type VisitorMessage = z.infer<typeof visitorMessage>;

/** What a visitor's browser sends over the WebSocket. */
export const visitorFrame = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("message"),
    /** The run `useChat` started for this message and waits to see finished. */
    runId: z.string().min(1).max(100),
    message: visitorMessage,
    place: visitorPlace,
  }),
  /** Makes a Staff Request, or takes it back. */
  z.object({ type: z.literal("request-staff") }),
  z.object({ type: z.literal("cancel-request") }),
  /** Where to send an answer once they have left. */
  z.object({ type: z.literal("email"), email: z.email().max(254) }),
  /** They have the chat in front of them, up to this message. */
  z.object({ type: z.literal("seen"), messageId: z.string().max(100) }),
]);

export type VisitorFrame = z.infer<typeof visitorFrame>;

export type VisitorAction = Exclude<VisitorFrame, { type: "message" }>;

const author = z.enum(["visitor", "assistant", "staff", "notice"]);

export type Author = z.infer<typeof author>;

/** One message, as the Conversation stores it. */
export const storedMessage = z.object({
  position: z.number(),
  id: z.string(),
  /** A notice says what happened, such as who joined. */
  author,
  /** Who wrote it, when that is a member of Staff. */
  name: z.string().nullable(),
  text: z.string(),
  at: z.number(),
  /** Whether a Takeover cut this answer short. */
  interrupted: z.number().transform((value) => value !== 0),
  /** What the Assistant looked up for this answer. Only Staff see it. */
  lookups: z
    .string()
    .transform((json) => z.array(z.string()).parse(JSON.parse(json))),
});

export type StoredMessage = z.infer<typeof storedMessage>;

/** What a message shown by `useChat` says about itself. An answer still being written has none. */
export const messageMetadata = z
  .object({
    author,
    at: z.number(),
    interrupted: z.boolean(),
    lookups: z.array(z.string()),
  })
  .partial();

export const staffMember = z.object({ id: z.string(), name: z.string() });

export type StaffMember = z.infer<typeof staffMember>;

/** What a visitor's chat shows besides the messages. */
export const visitorView = z.object({
  status,
  staffName: z.string().nullable(),
  /** Whether any Staff were there when the visitor asked for a person. */
  someoneThere: z.boolean(),
  /** Whether they have waited so long that the answer may come by email. */
  late: z.boolean(),
  /** Where that email goes. */
  email: z.string().nullable(),
  signedIn: z.boolean(),
  /** Whether the Assistant answers, or only Staff do. */
  hasAssistant: z.boolean(),
  /** Whether the Assistant is working on an answer. */
  isAnswering: z.boolean(),
  /** Whether the Assistant goes on only once they left an email address. */
  asksForEmail: z.boolean(),
  /** How many more answers they get from the Assistant today, if they had any. */
  answersLeft: z.number().nullable(),
  /** Whose limit keeps the Assistant from answering for today: theirs, or the whole shop's. */
  limit: z.enum(["visitor", "shop"]).nullable(),
  /** How many messages came since they last looked. */
  unseen: z.number(),
});

export type VisitorView = z.infer<typeof visitorView>;

/** What the inbox shows beside the messages of one Conversation. */
export const staffView = z.object({
  status,
  staff: staffMember.nullable(),
  waitingSince: z.number().nullable(),
  late: z.boolean(),
  visitor: z.object({
    email: z.string().nullable(),
    account: z
      .object({ id: z.string(), email: z.string(), name: z.string() })
      .nullable(),
    page: z.string().nullable(),
    here: z.boolean(),
  }),
});

export type StaffView = z.infer<typeof staffView>;
