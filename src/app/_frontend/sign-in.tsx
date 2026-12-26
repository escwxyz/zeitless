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
    <main className="mx-auto flex max-w-sm flex-col gap-6 px-4 py-16">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        <label className="flex flex-col gap-1">
          Email
          <input
            autoComplete="email"
            className="rounded border px-3 py-2"
            name="email"
            required
            type="email"
          />
        </label>
        <label className="flex flex-col gap-1">
          Password
          <input
            autoComplete="current-password"
            className="rounded border px-3 py-2"
            name="password"
            required
            type="password"
          />
        </label>
        {error === null ? null : (
          <p className="text-destructive" role="alert">
            {error}
          </p>
        )}
        <button
          className="bg-primary text-primary-foreground rounded px-3 py-2 disabled:opacity-50"
          disabled={pending}
          type="submit"
        >
          {pending ? "Signing in…" : "Sign in"}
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
