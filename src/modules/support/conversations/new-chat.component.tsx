import { getRouteApi, Link } from "@tanstack/react-router";
import { useState } from "react";

import { capture } from "@/modules/system/analytics/analytics";
import { useHumanCheck } from "@/modules/system/human-check/use-human-check.component";

import { startChat } from "./conversation.function";
import { MessageForm } from "./message-form.component";
import { useVisitorPlace } from "./use-visitor-place";

const layout = getRouteApi("/_frontend");

/** What a visitor sees before their first message. Nothing is stored until they send it. */
export function NewChat({
  onClose,
  onStarted,
}: {
  onClose: () => void;
  onStarted: () => void;
}) {
  const { chat, site } = layout.useLoaderData();
  const place = useVisitorPlace();
  const { start, widget, withToken } = useHumanCheck("chat");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const hasPolicy = site.legalPages.some(
    ({ slug }) => slug === "privacy-policy"
  );

  async function send(text: string): Promise<boolean> {
    const message = { id: crypto.randomUUID(), text };

    let failure: string | null =
      "We couldn't send that. Try again in a moment.";

    try {
      failure = await withToken(
        async (token) =>
          await startChat({
            data: { token, message, place: place() },
          })
      );
    } catch {
      // The request never arrived, which the message above says
    }

    setError(failure);

    if (failure === null) {
      capture("chat:conversation_start", {
        has_assistant: chat.hasAssistant,
      });
      onStarted();
    }

    return failure === null;
  }

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-y-auto px-5 py-6 sm:px-6">
        <p className="font-editorial text-title text-ink">
          {chat.greeting ?? "How can we help?"}
        </p>
        <p className="text-ink-secondary max-w-[44ch] text-sm text-pretty">
          Ask about a Piece, its measurements, shipping or an Order.{" "}
          {chat.hasAssistant
            ? "Our Assistant, an AI, answers right away, and you can ask for a person at any time."
            : `Someone from ${site.name} answers here, or by email if you leave your address.`}
        </p>
      </div>
      <div className="border-hairline safe-pb-5 flex flex-col gap-3 border-t px-5 pt-4 sm:px-6">
        {error === null ? null : (
          <p className="text-accent text-sm" role="alert">
            {error}
          </p>
        )}
        <MessageForm
          onFocus={start}
          onSend={async (text) => {
            setPending(true);
            const isSent = await send(text);
            setPending(false);

            return isSent;
          }}
          pending={pending}
        />
        {widget}
        <p className="text-ink-muted text-xs text-pretty">
          Our Staff {chat.hasAssistant ? "can read" : "read"} what you write. We
          delete it 90 days after the last message.
          {hasPolicy ? (
            <>
              {" "}
              <Link
                className="hover:text-ink underline underline-offset-2"
                onClick={onClose}
                params={{ page: "privacy-policy" }}
                to="/legal/$page"
              >
                Privacy Policy
              </Link>
            </>
          ) : null}
        </p>
      </div>
    </>
  );
}
