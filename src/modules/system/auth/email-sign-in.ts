import { authClient } from "./auth-client";

/** Emails a code to sign in with. Resolves to an error message, or `null` on success. */
export async function sendSignInCode(email: string): Promise<string | null> {
  const { error } = await authClient.emailOtp.sendVerificationOtp({
    email,
    type: "sign-in",
  });

  return error === null
    ? null
    : (error.message ?? "Could not send the code. Try again.");
}

const CODE_ERRORS = new Map([
  [
    "INVALID_OTP",
    "That code isn't right. Check the latest email, or send a new code.",
  ],
  ["OTP_EXPIRED", "That code has expired. Send a new one."],
  ["TOO_MANY_ATTEMPTS", "Too many wrong codes. Send a new one."],
]);

/**
 * Signs in with an emailed code, opening an Account on first use. Resolves to an error message,
 * or `null` on success.
 */
export async function signInWithCode(
  email: string,
  code: string
): Promise<string | null> {
  const { error } = await authClient.signIn.emailOtp({ email, otp: code });

  if (error === null) {
    return null;
  }

  return (
    CODE_ERRORS.get(error.code ?? "") ?? error.message ?? "Could not sign in."
  );
}
