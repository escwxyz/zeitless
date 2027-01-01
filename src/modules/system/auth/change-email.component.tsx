import { useState } from "react";

import { useAccountChange } from "@/hooks/use-account-change";
import { useFormSubmit } from "@/hooks/use-form-submit";
import { useHumanCheck } from "@/modules/system/human-check/use-human-check.component";

import { changeEmail, sendEmailChangeCode } from "./account-changes";
import { signInSchema } from "./auth.schema";
import { CodeForm } from "./code-form.component";
import { EMAIL_CODE_LENGTH, EMAIL_CODE_MINUTES } from "./email-code";
import { SettingsError, SettingsSection } from "./settings-section.component";

function NewEmail({
  current,
  locked,
  onSent,
}: {
  current: string;
  locked: boolean;
  onSent: (email: string) => void;
}) {
  const { start, widget, withToken } = useHumanCheck("sign-in-code");

  const { error, onSubmit, pending } = useFormSubmit(async (formData) => {
    const input = signInSchema.safeParse(Object.fromEntries(formData));

    if (!input.success) {
      return "Enter your new email address.";
    }

    const { email } = input.data;

    if (email.toLowerCase() === current.toLowerCase()) {
      return "That is already your email address.";
    }

    const message = await withToken(
      async (token) => await sendEmailChangeCode(email, token)
    );

    if (message === null) {
      onSent(email);
    }

    return message;
  });

  return (
    <form className="flex w-full max-w-md flex-col gap-4" onSubmit={onSubmit}>
      <div className="flex flex-col gap-1.5">
        <label className="eyebrow text-ink-muted" htmlFor="new-email">
          New Email Address
        </label>
        <input
          autoComplete="email"
          className="editorial-input"
          disabled={locked}
          id="new-email"
          name="email"
          onFocus={start}
          placeholder="you@example.com"
          required
          type="email"
        />
        <span className="field-error-text">
          Enter an email address in the format you@example.com.
        </span>
      </div>
      <SettingsError>{error}</SettingsError>
      {widget}
      <button
        className="btn-secondary self-start"
        disabled={pending || locked}
        type="submit"
      >
        {pending ? "Sending Code…" : "Email a Code"}
      </button>
    </form>
  );
}

/** Changes the address codes and Orders go to, once a code shows that the new one is theirs. */
export function ChangeEmail({
  email,
  locked,
}: {
  email: string;
  /** The last sign-in is too old for this. */
  locked: boolean;
}) {
  const showChange = useAccountChange();
  // Where the code went, once it has been sent
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);

  return (
    <SettingsSection
      description="You sign in with a code we send here, so there is no password to remember or reset. New Orders are confirmed to this address too."
      title="Email Address"
    >
      <p className="text-ink text-sm break-all">{email}</p>
      {codeSentTo === null ? (
        <NewEmail current={email} locked={locked} onSent={setCodeSentTo} />
      ) : (
        <div className="flex w-full max-w-md flex-col gap-4">
          <p className="text-ink-secondary text-sm text-pretty">
            Enter the {EMAIL_CODE_LENGTH}-digit code we emailed to{" "}
            <strong className="text-ink font-medium break-words">
              {codeSentTo}
            </strong>
            . It works for {EMAIL_CODE_MINUTES} minutes. Nothing arrives if
            another Account already uses this address.
          </p>
          <CodeForm
            action="Change Email"
            label="Confirmation Code"
            onCode={async (code) => {
              const message = await changeEmail(codeSentTo, code);

              if (message === null) {
                await showChange();
                setCodeSentTo(null);
              }

              return message;
            }}
            pendingAction="Changing…"
          />
          <button
            className="cursor-pointer self-start text-sm underline"
            onClick={() => {
              setCodeSentTo(null);
            }}
            type="button"
          >
            Use another address or send a new code
          </button>
        </div>
      )}
    </SettingsSection>
  );
}
