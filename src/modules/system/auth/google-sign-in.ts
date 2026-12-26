import { authClient } from "./auth-client";

const FAILED = "Could not sign in with Google.";

/** What to tell someone about the `?error=` code Better Auth returns them with. */
export function googleErrorMessage(code: string): string {
  switch (code) {
    case "access_denied": {
      return "Google sign-in was cancelled.";
    }

    case "account_not_linked": {
      return "An Account with this email already exists. Sign in with an emailed code instead.";
    }

    default: {
      return FAILED;
    }
  }
}

/**
 * Sends the browser to Google, which returns it to `callbackURL`, or to `errorCallbackURL` with
 * an `?error=` code. Opens an Account on first use. Resolves to an error message when Google sign-in can't start.
 */
export async function startGoogleSignIn(options: {
  callbackURL: string;
  errorCallbackURL: string;
}): Promise<string | null> {
  const { error } = await authClient.signIn.social({
    provider: "google",
    ...options,
  });

  return error ? (error.message ?? FAILED) : null;
}
