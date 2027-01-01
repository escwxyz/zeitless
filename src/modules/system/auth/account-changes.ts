import { authClient } from "./auth-client";
import { codeErrorMessage, humanCheckError } from "./email-sign-in";

const FAILED = "That didn't work. Try again in a moment.";

interface AuthError {
  code?: string;
  message?: string;
}

// What Better Auth answers when the sign-in is older than `RECENT_SIGN_IN_SECONDS`
const TOO_OLD = new Set(["SESSION_EXPIRED", "SESSION_NOT_FRESH"]);

const changeError = ({ code, message }: AuthError): string =>
  TOO_OLD.has(code ?? "")
    ? "You signed in more than a day ago. Sign in again to change this."
    : (message ?? FAILED);

// Each of these resolves to an error message, or `null` on success

export async function changeName(name: string): Promise<string | null> {
  const { error } = await authClient.updateUser({ name });

  return error === null ? null : changeError(error);
}

/** Emails a code to the new address, unless another Account has it. It doesn't say which. */
export async function sendEmailChangeCode(
  newEmail: string,
  token: string
): Promise<string | null> {
  const { error } = await authClient.emailOtp.requestEmailChange(
    { newEmail },
    { headers: { "x-captcha-response": token } }
  );

  return error === null ? null : (humanCheckError(error) ?? changeError(error));
}

export async function changeEmail(
  newEmail: string,
  code: string
): Promise<string | null> {
  const { error } = await authClient.emailOtp.changeEmail({
    newEmail,
    otp: code,
  });

  return error === null
    ? null
    : (codeErrorMessage(error) ?? changeError(error));
}

/** Sends the browser to Google, which returns it to the Account with an `?error=` on failure. */
export async function connectGoogle(): Promise<string | null> {
  const { error } = await authClient.linkSocial({
    provider: "google",
    callbackURL: "/account/security",
    errorCallbackURL: "/account/security",
  });

  return error === null ? null : changeError(error);
}

export async function disconnectGoogle(id: string): Promise<string | null> {
  const { error } = await authClient.unlinkAccount({ accountId: id });

  return error === null ? null : changeError(error);
}

export async function signOutOtherDevices(): Promise<string | null> {
  const { error } = await authClient.revokeOtherSessions();

  return error === null ? null : changeError(error);
}

export async function deleteAccount(): Promise<string | null> {
  const { error } = await authClient.deleteUser();

  return error === null ? null : changeError(error);
}
