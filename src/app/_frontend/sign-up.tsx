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
    <main className="mx-auto flex max-w-sm flex-col gap-6 px-4 py-16">
      <h1 className="text-2xl font-semibold">Create an account</h1>
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        <label className="flex flex-col gap-1">
          Name
          <input
            autoComplete="name"
            className="rounded border px-3 py-2"
            name="name"
            required
          />
        </label>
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
            autoComplete="new-password"
            className="rounded border px-3 py-2"
            minLength={8}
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
          {pending ? "Creating account…" : "Create account"}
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
