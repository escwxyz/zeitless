import { GoogleLogoIcon } from "@phosphor-icons/react/dist/ssr/GoogleLogo";

import { useFormSubmit } from "@/hooks/use-form-submit";
import { noteSignIn } from "@/modules/system/analytics/analytics";

import { googleErrorMessage, startGoogleSignIn } from "./google-sign-in";

/** Signs in with Google, creating the Account on first use. */
export function GoogleSignIn({
  error: errorCode,
  redirect,
}: {
  /** The code a failed attempt returned with */
  error?: string;
  redirect?: string;
}) {
  const { error, onSubmit, pending } = useFormSubmit(async () => {
    noteSignIn("google");

    return await startGoogleSignIn({
      callbackURL: redirect ?? "/account",
      errorCallbackURL:
        redirect === undefined
          ? "/sign-in"
          : `/sign-in?${new URLSearchParams({ redirect }).toString()}`,
    });
  });

  const message =
    error ?? (errorCode === undefined ? null : googleErrorMessage(errorCode));

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit}>
      {message === null ? null : (
        <p className="text-accent" role="alert">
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
