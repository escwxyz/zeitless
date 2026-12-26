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
  signInSchema,
} from "@/modules/system/auth/auth.schema";
import { GoogleSignIn } from "@/modules/system/auth/google-sign-in.component";

const route = getRouteApi("/_frontend/sign-in");

function SignInPage() {
  const { error: googleError, redirect } = route.useSearch();
  const navigate = useNavigate();

  const { error, onSubmit, pending } = useFormSubmit(async (formData) => {
    const input = signInSchema.safeParse(Object.fromEntries(formData));

    if (!input.success) {
      return "Enter your email and password.";
    }

    const result = await authClient.signIn.email(input.data);

    if (result.error) {
      return result.error.message ?? "Could not sign in.";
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
        <h1 className="font-editorial text-headline text-ink">Sign in</h1>
        <p className="text-ink-secondary text-sm">
          Access every Order placed with your email address.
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
            placeholder="you@example.com"
            required
            type="email"
          />
          <span className="field-error-text">Enter a valid email address.</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="eyebrow text-ink-muted" htmlFor="signin-password">
            Password
          </label>
          <input
            autoComplete="current-password"
            className="editorial-input"
            id="signin-password"
            name="password"
            required
            type="password"
          />
          <span className="field-error-text">Enter your password.</span>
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
          {pending ? "Signing in…" : "Sign In"}
        </button>
      </form>
      <GoogleSignIn error={googleError} page="/sign-in" redirect={redirect} />
      <p>
        New here?{" "}
        <Link className="underline" search={{ redirect }} to="/sign-up">
          Create an account
        </Link>
      </p>
    </main>
  );
}

export const Route = createFileRoute("/_frontend/sign-in")({
  component: SignInPage,
  head: () => ({ meta: [{ title: "Sign in" }] }),
  validateSearch: authSearchSchema,
});
