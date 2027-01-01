import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import { useState, useTransition } from "react";

import { confirmNewsSignUp } from "@/modules/marketing/subscribers/subscribers.function";
import { capture } from "@/modules/system/analytics/analytics";
import { pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/news/confirm/$token");

type Outcome = "asking" | "confirmed" | "expired" | "failed";

const COPY: Record<Outcome, { title: string; text: string }> = {
  asking: {
    title: "Confirm your sign-up.",
    text: "You'll get our Newsletter, and word of each Drop before it is released. You can unsubscribe from any of these emails.",
  },
  confirmed: {
    title: "You're signed up.",
    text: "We'll email you when there is something worth showing.",
  },
  expired: {
    title: "This link no longer works.",
    text: "It may be too old, or replaced by a newer one. Sign up again at the bottom of this page to get a new link.",
  },
  failed: {
    title: "That didn't work.",
    text: "We couldn't confirm your sign-up. Try again in a moment.",
  },
};

// Confirming takes a press of the button. Mail scanners open links on their own, which would
// otherwise confirm for people who never agreed.
function ConfirmNewsPage() {
  const { token } = route.useParams();
  const [outcome, setOutcome] = useState<Outcome>("asking");
  const [pending, startTransition] = useTransition();
  const { title, text } = COPY[outcome];

  function handleConfirm() {
    startTransition(async () => {
      let next: Outcome = "failed";

      try {
        const confirmed = await confirmNewsSignUp({ data: { token } });
        next = confirmed ? "confirmed" : "expired";

        if (confirmed) {
          capture("newsletter:sign_up_confirm", {});
        }
      } catch {
        // Stays "failed", with the button to try again
      }

      startTransition(() => {
        setOutcome(next);
      });
    });
  }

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
      {outcome === "asking" || outcome === "failed" ? (
        <button
          className="btn-primary"
          disabled={pending}
          onClick={handleConfirm}
          type="button"
        >
          {pending ? "Confirming…" : "Confirm"}
        </button>
      ) : (
        <Link className="btn-secondary" to="/shop">
          Browse Catalogue
        </Link>
      )}
    </main>
  );
}

export const Route = createFileRoute("/_frontend/news/confirm/$token")({
  component: ConfirmNewsPage,
  head: ({ matches }) =>
    pageSeo(matches, { title: "Confirm your sign-up", noIndex: true }),
});
