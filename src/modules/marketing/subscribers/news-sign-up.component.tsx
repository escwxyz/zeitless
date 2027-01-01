import { ArrowRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { useFormSubmit } from "@/hooks/use-form-submit";
import { capture } from "@/modules/system/analytics/analytics";
import { useHumanCheck } from "@/modules/system/human-check/use-human-check.component";

import { parseSignUpForm } from "./subscriber.schema";
import { signUpForNews } from "./subscribers.function";

/** The footer's sign-up for the Newsletter and Drop Announcements. */
export function NewsSignUp({
  hasPrivacyPolicy,
  siteName,
}: {
  hasPrivacyPolicy: boolean;
  siteName: string;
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

      if (failure === null) {
        capture("newsletter:sign_up_submit", {});
      }

      return failure;
    } catch {
      return "We couldn't sign you up. Try again in a moment.";
    }
  });

  return (
    <section
      aria-labelledby="news-heading"
      className="flex w-full flex-col gap-5 md:max-w-md"
    >
      <div className="flex flex-col gap-3">
        <h2
          className="font-editorial text-3xl leading-tight lg:text-4xl"
          id="news-heading"
        >
          News from <em>{siteName}</em>
        </h2>
        <p className="text-ink-secondary text-sm leading-relaxed text-pretty">
          Get our newsletter and hear about upcoming Drops. Unsubscribe at any
          time.
          {hasPrivacyPolicy ? (
            <>
              {" "}
              <Link
                className="hover:text-ink underline underline-offset-2"
                params={{ page: "privacy-policy" }}
                to="/legal/$page"
              >
                Privacy Policy
              </Link>
              .
            </>
          ) : null}
        </p>
      </div>
      {requested ? (
        <output className="text-ink text-sm">
          Check your inbox for a link to confirm your email address.
        </output>
      ) : (
        <form className="flex w-full flex-col gap-2" onSubmit={onSubmit}>
          <label className="sr-only" htmlFor="news-email">
            Email address
          </label>
          <div>
            <div className="peer border-hairline-strong has-user-invalid:border-accent not-has-user-invalid:has-focus-visible:border-ink flex items-center gap-2 border-b transition-colors">
              <input
                aria-errormessage="news-email-error"
                autoComplete="email"
                className="placeholder:text-ink-muted min-h-12 min-w-0 flex-1 bg-transparent text-base outline-hidden"
                id="news-email"
                name="email"
                onFocus={start}
                placeholder="Email address"
                required
                type="email"
              />
              <button
                className="hover:text-ink-secondary inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 text-sm font-medium disabled:cursor-wait"
                disabled={pending}
                type="submit"
              >
                {pending ? "Signing up…" : "Sign up"}
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </button>
            </div>
            <p
              className="text-accent mt-2 hidden text-sm peer-has-user-invalid:block"
              id="news-email-error"
            >
              Enter a valid email address.
            </p>
            {widget}
          </div>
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
