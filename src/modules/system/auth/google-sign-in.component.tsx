import { GoogleLogoIcon } from "@phosphor-icons/react/dist/ssr/GoogleLogo";

import { useFormSubmit } from "@/hooks/use-form-submit";

import { googleErrorMessage, startGoogleSignIn } from "./google-sign-in";

/** Signs in with Google, creating the Account on first use. */
export function GoogleSignIn({
  error: errorCode,
  page,
  redirect,
}: {
  /** The code a failed attempt returned with */
  error?: string;
  /** Where a failed attempt returns to */
  page: "/sign-in" | "/sign-up";
  redirect?: string;
}) {
  const { error, onSubmit, pending } = useFormSubmit(
    async () =>
      await startGoogleSignIn({
        callbackURL: redirect ?? "/account",
        errorCallbackURL:
          redirect === undefined
            ? page
            : `${page}?${new URLSearchParams({ redirect }).toString()}`,
        requestSignUp: true,
      })
  );

  const message =
    error ?? (errorCode === undefined ? null : googleErrorMessage(errorCode));

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit}>
      {message === null ? null : (
        <p className="text-destructive" role="alert">
          {message}
        </p>
      )}
      <button
        className="flex items-center justify-center gap-2 rounded border px-3 py-2 disabled:opacity-50"
        disabled={pending}
        type="submit"
      >
        <GoogleLogoIcon aria-hidden weight="bold" />
        Continue with Google
      </button>
    </form>
  );
}
