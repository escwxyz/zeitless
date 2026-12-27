import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { useFormSubmit } from "@/hooks/use-form-submit";
import { useHumanCheck } from "@/modules/system/human-check/use-human-check.component";

import { parseSignUpForm } from "./subscriber.schema";
import { signUpForNews } from "./subscribers.function";

/** The footer's sign-up for the Newsletter and Drop Announcements. */
export function NewsSignUp({
  hasPrivacyPolicy,
}: {
  hasPrivacyPolicy: boolean;
}) {
  const [requested, setRequested] = useState(false);

  const { start, widget, withToken } = useHumanCheck("news-sign-up");

  const { error, onSubmit, pending } = useFormSubmit(async (formData) => {
    const form = parseSignUpForm(formData);

    if (!form.success) {
      return form.error.issues[0]?.message ?? "Enter your email address.";
    }

    const { email } = form.data;

    try {
      const failure = await withToken(
        async (token) => await signUpForNews({ data: { email, token } })
      );

      setRequested(failure === null);

      return failure;
    } catch {
      return "We couldn't sign you up. Try again in a moment.";
    }
  });

  return (
    <section
      aria-labelledby="news-heading"
      className="border-hairline flex flex-col gap-4 border-b pb-10 md:flex-row md:items-start md:justify-between md:gap-12"
    >
      <div className="flex max-w-sm flex-col gap-2">
        <h2 className="eyebrow text-ink-muted" id="news-heading">
          News
        </h2>
        <p className="text-ink-secondary text-sm text-pretty">
          Our Newsletter, and word of each Drop before it is released.
          Unsubscribe at any time.
        </p>
      </div>
      {requested ? (
        <output className="text-ink text-sm">
          Check your inbox: we sent you a link to confirm.
        </output>
      ) : (
        <form
          className="flex w-full max-w-md flex-col gap-2"
          onSubmit={onSubmit}
        >
          <label className="sr-only" htmlFor="news-email">
            Email address
          </label>
          <div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="flex-1">
                <input
                  autoComplete="email"
                  className="editorial-input"
                  id="news-email"
                  name="email"
                  onFocus={start}
                  placeholder="you@example.com"
                  required
                  type="email"
                />
                <span className="field-error-text mt-1">
                  Enter a valid email address.
                </span>
              </div>
              <button
                className="btn-primary shrink-0"
                disabled={pending}
                type="submit"
              >
                {pending ? "Signing up…" : "Sign up"}
              </button>
            </div>
            {widget}
          </div>
          {hasPrivacyPolicy ? (
            <p className="text-ink-muted text-xs">
              How we handle your address:{" "}
              <Link
                className="link-editorial"
                params={{ page: "privacy-policy" }}
                to="/legal/$page"
              >
                Privacy Policy
              </Link>
            </p>
          ) : null}
          {error === null ? null : (
            <p className="text-accent text-xs font-medium" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
