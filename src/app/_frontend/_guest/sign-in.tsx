import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useState } from "react";

import { useFormSubmit } from "@/hooks/use-form-submit";
import { useSessionChange } from "@/hooks/use-session-change";
import { signInSchema } from "@/modules/system/auth/auth.schema";
import { sendSignInCode } from "@/modules/system/auth/email-sign-in";
import { EnterCode } from "@/modules/system/auth/enter-code.component";
import { GoogleSignIn } from "@/modules/system/auth/google-sign-in.component";
import { useHumanCheck } from "@/modules/system/human-check/use-human-check.component";
import { pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/_guest/sign-in");

function SignInPage() {
  const { error: googleError, redirect } = route.useSearch();
  const changeSession = useSessionChange();
  // Where the code went, once it has been sent
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);

  const { start, widget, withToken } = useHumanCheck("sign-in-code");

  const { error, onSubmit, pending } = useFormSubmit(async (formData) => {
    const input = signInSchema.safeParse(Object.fromEntries(formData));

    if (!input.success) {
      return "Enter your email address.";
    }

    const { email } = input.data;

    const message = await withToken(
      async (token) => await sendSignInCode(email, token)
    );

    if (message === null) {
      setCodeSentTo(email);
    }

    return message;
  });

  if (codeSentTo !== null) {
    return (
      <EnterCode
        email={codeSentTo}
        onBack={() => {
          setCodeSentTo(null);
        }}
        onSignedIn={async () => {
          await changeSession(redirect ?? "/account");
        }}
      />
    );
  }

  return (
    <>
      <header className="flex flex-col gap-2.5">
        <p className="eyebrow text-ink-muted">Customer Account</p>
        <h1 className="font-editorial text-headline text-ink">Sign in</h1>
        <p className="text-ink-secondary text-sm text-pretty">
          We email you a code, so there is no password to remember. New here?
          This opens your Account, with every Order placed with your email
          address, including earlier Guest Orders.
        </p>
      </header>

      <form
        className="border-hairline bg-surface-elevated flex flex-col gap-5 border p-6 sm:p-8"
        onSubmit={onSubmit}
      >
        <div className="flex flex-col gap-1.5">
          <label className="eyebrow text-ink-muted" htmlFor="signin-email">
            Email Address
          </label>
          <input
            autoComplete="email"
            className="editorial-input"
            id="signin-email"
            name="email"
            onFocus={start}
            placeholder="you@example.com"
            required
            type="email"
          />
          <span className="field-error-text">
            Enter an email address in the format you@example.com.
          </span>
        </div>

        {error === null ? null : (
          <p className="text-accent text-xs font-medium" role="alert">
            {error}
          </p>
        )}

        <div>
          {widget}
          <button
            className="btn-primary mt-1 w-full"
            disabled={pending}
            type="submit"
          >
            {pending ? "Sending Code…" : "Email Me a Code"}
          </button>
        </div>
      </form>
      <GoogleSignIn error={googleError} redirect={redirect} />
    </>
  );
}

export const Route = createFileRoute("/_frontend/_guest/sign-in")({
  component: SignInPage,
  head: ({ matches }) => pageSeo(matches, { title: "Sign in", noIndex: true }),
});
