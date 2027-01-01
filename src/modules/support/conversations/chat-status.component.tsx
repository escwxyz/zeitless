import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";

import { capture } from "@/modules/system/analytics/analytics";

import { ASK_FOR_STAFF } from "./conversation.schema";
import type { VisitorAction, VisitorView } from "./conversation.schema";

const linkClass =
  "text-ink hover:text-ink-secondary min-h-11 cursor-pointer text-left underline underline-offset-4 transition-colors sm:min-h-0";

/** Asks where to reach the visitor. */
function EmailForm({
  act,
  label,
  onDone,
}: {
  act: (action: VisitorAction) => boolean;
  label: string;
  onDone: () => void;
}) {
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="flex flex-col gap-1.5"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();

        const input = z
          .object({ email: z.string().trim().pipe(z.email().max(254)) })
          .safeParse(Object.fromEntries(new FormData(event.currentTarget)));

        if (!input.success) {
          setError("Enter an email address in the format you@example.com.");
        } else if (act({ type: "email", email: input.data.email })) {
          onDone();
        } else {
          setError("There is no connection. Try again in a moment.");
        }
      }}
    >
      <label className="text-ink-secondary" htmlFor="chat-email">
        {label}
      </label>
      <div className="border-hairline-strong focus-within:border-ink flex items-center border-b transition-colors">
        <input
          aria-describedby={error === null ? undefined : "chat-email-error"}
          aria-invalid={error !== null}
          autoComplete="email"
          className="placeholder:text-ink-muted min-h-11 min-w-0 flex-1 bg-transparent text-base outline-hidden"
          id="chat-email"
          name="email"
          placeholder="you@example.com"
          type="email"
        />
        <button
          className="hover:text-ink-secondary min-h-11 shrink-0 cursor-pointer pl-3 font-medium"
          type="submit"
        >
          Save
        </button>
      </div>
      {error === null ? null : (
        <p className="text-accent text-xs" id="chat-email-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

const answers = (count: number) =>
  count === 1 ? "1 more answer" : `${count} more answers`;

/** What the visitor should know about the Assistant while it has the Conversation. */
function assistantText({
  answersLeft,
  asksForEmail,
  hasAssistant,
  isAnswering,
  limit,
}: VisitorView): string {
  if (isAnswering) {
    return "The Assistant is writing…";
  }

  if (asksForEmail) {
    return "To go on with the Assistant, leave your email address. We only use it for this chat.";
  }

  if (limit === "visitor") {
    return "That was the last answer the Assistant can give you today. You can still talk to a person.";
  }

  if (limit === "shop") {
    return "The Assistant can't answer any more today. You can still talk to a person.";
  }

  if (!hasAssistant) {
    return "Write again if there is anything else.";
  }

  return `The Assistant, an AI, answers you${answersLeft === null ? "" : `. It can give you ${answers(answersLeft)} today`}.`;
}

function statusText(view: VisitorView): string {
  const { asksForEmail, email, late, someoneThere, staffName, status } = view;

  const byEmail =
    email === null
      ? "Leave your email address and we'll reply there if you go."
      : `You can leave. We'll reply to ${email}.`;

  if (status === "assistant" || asksForEmail) {
    return assistantText(view);
  }

  if (late) {
    return `This is taking longer than usual. ${byEmail}`;
  }

  switch (status) {
    case "waiting": {
      return someoneThere
        ? "We've asked someone to join."
        : `Nobody is here right now. ${byEmail}`;
    }

    case "staff": {
      return `You're talking to ${staffName ?? "Staff"}.`;
    }

    case "closed": {
      return "This Conversation is closed. Write to open it again.";
    }

    default: {
      return "";
    }
  }
}

/** Who answers now, and what the visitor can do about it. */
export function ChatStatus({
  act,
  view,
}: {
  act: (action: VisitorAction) => boolean;
  view: VisitorView;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const { asksForEmail, email, late, signedIn, someoneThere, status } = view;

  const text = statusText(view);
  const mayTakeLong = late || (status === "waiting" && !someoneThere);
  const offersEmail = mayTakeLong && !signedIn;

  return (
    <div className="flex flex-col gap-3 text-sm">
      <p aria-live="polite" className="text-ink-secondary text-pretty">
        {text}
      </p>
      {asksForEmail || (offersEmail && (email === null || isEditing)) ? (
        <EmailForm
          act={act}
          label={
            asksForEmail ? "Email address" : "Email address for the answer"
          }
          onDone={() => {
            setIsEditing(false);
          }}
        />
      ) : null}
      <div className="flex flex-wrap gap-x-5 empty:hidden">
        {offersEmail && email !== null && !isEditing ? (
          <button
            className={linkClass}
            onClick={() => {
              setIsEditing(true);
            }}
            type="button"
          >
            Change email address
          </button>
        ) : null}
        {status === "waiting" ? (
          <button
            className={linkClass}
            onClick={() => {
              act({ type: "cancel-request" });
            }}
            type="button"
          >
            Cancel request
          </button>
        ) : null}
        {asksForEmail ? (
          <Link className={linkClass} to="/sign-in">
            Sign in instead
          </Link>
        ) : null}
        {status === "assistant" || asksForEmail ? (
          <button
            className={linkClass}
            onClick={() => {
              if (act({ type: "request-staff" })) {
                capture("chat:staff_request", {});
              }
            }}
            type="button"
          >
            {ASK_FOR_STAFF}
          </button>
        ) : null}
      </div>
    </div>
  );
}
