import { authClient } from "./auth-client";

const FAILED = "Could not sign in with Google.";

/** What to tell someone about the `?error=` code Better Auth returns them with. */
export function googleErrorMessage(code: string): string {
  switch (code) {
    case "access_denied": {
      return "Google sign-in was cancelled.";
    }

    case "account_not_linked": {
      return "An account with this email already exists, but the email isn't confirmed yet. Open the link in the confirmation email, then try Google again.";
    }

    case "signup_disabled": {
      return "No account uses this Google email.";
    }

    default: {
      return FAILED;
    }
  }
}

/**
 * Sends the browser to Google, which returns it to `callbackURL`, or to `errorCallbackURL` with
 * an `?error=` code. Resolves to an error message when Google sign-in can't start.
 */
export async function startGoogleSignIn(options: {
  callbackURL: string;
  errorCallbackURL: string;
  /** Create an account when none uses the Google email */
  requestSignUp: boolean;
}): Promise<string | null> {
  const { error } = await authClient.signIn.social({
    provider: "google",
    ...options,
  });

  return error ? (error.message ?? FAILED) : null;
}
