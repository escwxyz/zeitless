import {
  createFileRoute,
  getRouteApi,
  Link,
  useNavigate,
} from "@tanstack/react-router";

import { useFormSubmit } from "@/hooks/use-form-submit";
import { authClient } from "@/modules/system/auth/auth-client";
import {
  authSearchSchema,
  signUpSchema,
} from "@/modules/system/auth/auth.schema";
import { GoogleSignIn } from "@/modules/system/auth/google-sign-in.component";

const route = getRouteApi("/_frontend/sign-up");

function SignUpPage() {
  const { error: googleError, redirect } = route.useSearch();
  const navigate = useNavigate();

  const { error, onSubmit, pending } = useFormSubmit(async (formData) => {
    const input = signUpSchema.safeParse(Object.fromEntries(formData));

    if (!input.success) {
      return "Enter your name, email and a password of at least 8 characters.";
    }

    const result = await authClient.signUp.email(input.data);

    if (result.error) {
      return result.error.message ?? "Could not create the account.";
    }

    await navigate({ href: redirect ?? "/account" });

    return null;
  });

  return (
    <main
      className="mx-auto flex w-full max-w-md flex-col gap-8 px-5 py-16 md:py-24"
      id="main"
    >
      <header className="flex flex-col gap-2.5">
        <p className="eyebrow text-ink-muted">Customer Account</p>
        <h1 className="font-editorial text-headline text-ink">
          Create an Account
        </h1>
        <p className="text-ink-secondary text-sm text-pretty">
          Your Account collects every Order placed with your email address,
          including earlier Guest Orders.
        </p>
      </header>

      <form
        className="border-hairline bg-surface-elevated flex flex-col gap-5 border p-6 sm:p-8"
        onSubmit={onSubmit}
      >
        <div className="flex flex-col gap-1.5">
          <label className="eyebrow text-ink-muted" htmlFor="signup-name">
            Full Name
          </label>
          <input
            autoComplete="name"
            className="editorial-input"
            id="signup-name"
            name="name"
            required
          />
          <span className="field-error-text">Enter your name.</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="eyebrow text-ink-muted" htmlFor="signup-email">
            Email Address
          </label>
          <input
            autoComplete="email"
            className="editorial-input"
            id="signup-email"
            name="email"
            placeholder="you@example.com"
            required
            type="email"
          />
          <span className="field-error-text">
            Enter an email address in the format you@example.com.
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="eyebrow text-ink-muted" htmlFor="signup-password">
            Password
          </label>
          <span className="text-ink-muted text-xs" id="signup-password-hint">
            Must be at least 8 characters.
          </span>
          <input
            aria-describedby="signup-password-hint"
            autoComplete="new-password"
            className="editorial-input"
            id="signup-password"
            minLength={8}
            name="password"
            required
            type="password"
          />
          <span className="field-error-text">
            Password must be at least 8 characters.
          </span>
        </div>

        {error === null ? null : (
          <p className="text-accent text-xs font-medium" role="alert">
            {error}
          </p>
        )}

        <button
          className="btn-primary mt-1 w-full"
          disabled={pending}
          type="submit"
        >
          {pending ? "Creating Account…" : "Create Account"}
        </button>
      </form>
      <GoogleSignIn error={googleError} page="/sign-up" redirect={redirect} />
      <p>
        Already have an account?{" "}
        <Link className="underline" search={{ redirect }} to="/sign-in">
          Sign in
        </Link>
      </p>
    </main>
  );
}

export const Route = createFileRoute("/_frontend/sign-up")({
  component: SignUpPage,
  head: () => ({ meta: [{ title: "Create an account" }] }),
  validateSearch: authSearchSchema,
});
