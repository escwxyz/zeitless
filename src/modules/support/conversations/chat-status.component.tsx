import { useState } from "react";
import { z } from "zod";

import type { VisitorAction, VisitorView } from "./conversation.schema";

const linkClass =
  "text-ink hover:text-ink-secondary min-h-11 cursor-pointer text-left underline underline-offset-4 transition-colors sm:min-h-0";

/** Asks where to send an answer that comes after the visitor has left. */
function EmailForm({
  act,
  onDone,
}: {
  act: (action: VisitorAction) => boolean;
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
        Email address for the answer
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

function statusText({
  email,
  late,
  someoneThere,
  staffName,
  status,
}: VisitorView): string | null {
  const byEmail =
    email === null
      ? "Leave your email address and we'll reply there if you go."
      : `You can leave. We'll reply to ${email}.`;

  if (status === "assistant") {
    return null;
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
      return null;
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
  const { email, late, signedIn, someoneThere, status } = view;

  const text = statusText(view);
  const mayTakeLong = late || (status === "waiting" && !someoneThere);
  const asksForEmail = mayTakeLong && !signedIn;

  return (
    <div className="flex flex-col gap-3 text-sm">
      <p aria-live="polite" className="text-ink-secondary text-pretty">
        {text}
      </p>
      {asksForEmail && (email === null || isEditing) ? (
        <EmailForm
          act={act}
          onDone={() => {
            setIsEditing(false);
          }}
        />
      ) : null}
      <div className="flex flex-wrap gap-x-5 empty:hidden">
        {asksForEmail && email !== null && !isEditing ? (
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
        {status === "assistant" ? (
          <button
            className={linkClass}
            onClick={() => {
              act({ type: "request-staff" });
            }}
            type="button"
          >
            Talk to a person
          </button>
        ) : null}
      </div>
    </div>
  );
}
