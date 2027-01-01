import { GoogleLogoIcon } from "@phosphor-icons/react/dist/ssr/GoogleLogo";

import { useAccountChange } from "@/hooks/use-account-change";
import { useFormSubmit } from "@/hooks/use-form-submit";

import { connectGoogle, disconnectGoogle } from "./account-changes";
import { googleConnectionError } from "./google-sign-in";
import { SettingsError, SettingsSection } from "./settings-section.component";

/** Whether the Account can be signed in to with Google. */
export function GoogleConnection({
  email,
  error: errorCode,
  googleId,
  locked,
}: {
  email: string;
  /** The code a failed attempt returned with. */
  error?: string;
  /** `null` while Google isn't connected. */
  googleId: string | null;
  /** The last sign-in is too old to disconnect it. */
  locked: boolean;
}) {
  const showChange = useAccountChange();
  const connected = googleId !== null;

  const { error, onSubmit, pending } = useFormSubmit(async () => {
    if (googleId === null) {
      return await connectGoogle();
    }

    const message = await disconnectGoogle(googleId);

    if (message === null) {
      await showChange();
    }

    return message;
  });

  return (
    <SettingsSection
      description={
        connected
          ? "You can sign in with Google or with an emailed code. If you disconnect it, signing in with Google again connects it again."
          : `Sign in without a code, using the Google account of ${email}.`
      }
      title="Google"
    >
      <p className="text-ink flex items-center gap-2 text-sm">
        <GoogleLogoIcon aria-hidden weight="bold" />
        {connected ? "Connected" : "Not connected"}
      </p>
      <SettingsError>
        {error ??
          (errorCode === undefined || connected
            ? null
            : googleConnectionError(errorCode))}
      </SettingsError>
      <form onSubmit={onSubmit}>
        <button
          className="btn-secondary btn-sm"
          disabled={pending || (connected && locked)}
          type="submit"
        >
          {connected ? "Disconnect" : "Connect Google"}
        </button>
      </form>
    </SettingsSection>
  );
}
