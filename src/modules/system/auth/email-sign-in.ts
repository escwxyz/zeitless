import { HUMAN_CHECK_FAILED } from "@/modules/system/human-check/human-check";

import { authClient } from "./auth-client";

// What Better Auth's captcha plugin answers
const HUMAN_CHECK_ERRORS = new Set([
  "MISSING_RESPONSE",
  "VERIFICATION_FAILED",
  "UNKNOWN_ERROR",
]);

/** Emails a code to sign in with. Resolves to an error message, or `null` on success. */
export async function sendSignInCode(
  email: string,
  token: string
): Promise<string | null> {
  const { error } = await authClient.emailOtp.sendVerificationOtp(
    { email, type: "sign-in" },
    { headers: { "x-captcha-response": token } }
  );

  if (error === null) {
    return null;
  }

  return HUMAN_CHECK_ERRORS.has(error.code ?? "")
    ? HUMAN_CHECK_FAILED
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
