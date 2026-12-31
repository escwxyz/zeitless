import {
  createFileRoute,
  getRouteApi,
  Link,
  useRouter,
} from "@tanstack/react-router";
import { useSetAtom } from "jotai";
import { useEffect, useState } from "react";

import { chatOpenAtom, conversationAtom } from "@/atoms/ui";
import { openChatLink } from "@/modules/support/conversations/conversation.function";
import { pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/chat/$token");

type Outcome = "opening" | "open" | "gone" | "failed";

const COPY: Record<Outcome, { title: string; text: string }> = {
  opening: {
    title: "One moment.",
    text: "We're opening your Conversation.",
  },
  open: {
    title: "Welcome back.",
    text: "Your Conversation is open beside this page. You can also reach it with the button in the lower corner of every page.",
  },
  gone: {
    title: "This link no longer works.",
    text: "We delete a Conversation 90 days after its last message. If it belongs to an Account, sign in to that one first.",
  },
  failed: {
    title: "That didn't work.",
    text: "We couldn't open your Conversation. Reload the page to try again.",
  },
};

/** Where the link in an email leads. It opens the Conversation in this browser from now on. */
function ChatLinkPage() {
  const { token } = route.useParams();
  const router = useRouter();
  const openChat = useSetAtom(chatOpenAtom);
  const setConversation = useSetAtom(conversationAtom);
  const [outcome, setOutcome] = useState<Outcome>("opening");
  const { text, title } = COPY[outcome];

  useEffect(() => {
    let current = true;

    async function open() {
      let next: Awaited<ReturnType<typeof openChatLink>> | "failed" = "failed";

      try {
        next = await openChatLink({ data: { token } });
      } catch {
        // Stays "failed"
      }

      if (!current) {
        return;
      }

      if (next === "sign-in") {
        await router.navigate({
          replace: true,
          search: { redirect: `/chat/${token}` },
          to: "/sign-in",
        });

        return;
      }

      setOutcome(next);

      if (next === "open") {
        setConversation(Date.now());
        openChat(true);
      }
    }

    void open();

    return () => {
      current = false;
    };
  }, [openChat, router, setConversation, token]);

  return (
    <main
      className="mx-auto flex w-full max-w-2xl flex-col items-start gap-6 px-5 py-20 md:py-28"
      id="main"
    >
      <div aria-live="polite" className="flex flex-col gap-6">
        <h1 className="font-editorial text-display text-ink">{title}</h1>
        <p className="text-ink-secondary max-w-[56ch] text-base leading-relaxed text-pretty">
          {text}
        </p>
      </div>
      {outcome === "open" ? (
        <button
          className="btn-primary"
          onClick={() => {
            openChat(true);
          }}
          type="button"
        >
          Open the chat
        </button>
      ) : (
        <Link className="btn-secondary" to="/shop">
          Browse Catalogue
        </Link>
      )}
    </main>
  );
}

export const Route = createFileRoute("/_frontend/chat/$token")({
  component: ChatLinkPage,
  head: ({ matches }) =>
    pageSeo(matches, { title: "Your Conversation", noIndex: true }),
});
