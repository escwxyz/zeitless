import { useState, useTransition } from "react";

import { noteSignIn } from "@/modules/system/analytics/analytics";
import { useHumanCheck } from "@/modules/system/human-check/use-human-check.component";

import { CodeForm } from "./code-form.component";
import { EMAIL_CODE_LENGTH, EMAIL_CODE_MINUTES } from "./email-code";
import { sendSignInCode, signInWithCode } from "./email-sign-in";

/** The step after the email address: enter the code sent to it. */
export function EnterCode({
  email,
  onBack,
  onSignedIn,
}: {
  email: string;
  onBack: () => void;
  onSignedIn: () => Promise<void>;
}) {
  const [notice, setNotice] = useState<string | null>(null);
  // Starts the form over for each new code
  const [codesSent, setCodesSent] = useState(1);
  const [resending, startResending] = useTransition();

  const { widget, withToken } = useHumanCheck("sign-in-code");

  function handleResend() {
    startResending(async () => {
      const message = await withToken(
        async (token) => await sendSignInCode(email, token)
      );

      startResending(() => {
        if (message === null) {
          setCodesSent((count) => count + 1);
          setNotice("We sent a new code. Earlier codes no longer work.");
        } else {
          setNotice(message);
        }
      });
    });
  }

  return (
    <>
      <header className="flex flex-col gap-2.5">
        <p className="eyebrow text-ink-muted">Customer Account</p>
        <h1 className="font-editorial text-headline text-ink">
          Check your email
        </h1>
        <p className="text-ink-secondary text-sm text-pretty">
          Enter the {EMAIL_CODE_LENGTH}-digit code we emailed to{" "}
          <strong className="text-ink font-medium break-words">{email}</strong>.
          It works for {EMAIL_CODE_MINUTES} minutes.
        </p>
      </header>

      <CodeForm
        action="Sign In"
        className="border-hairline bg-surface-elevated border p-6 sm:p-8"
        key={codesSent}
        label="Sign-in Code"
        onCode={async (code) => {
          const message = await signInWithCode(email, code);

          if (message === null) {
            noteSignIn("email");
            await onSignedIn();
          }

          return message;
        }}
        pendingAction="Signing in…"
      />

      <div className="flex flex-col items-start gap-3 text-sm">
        <p className="text-ink-secondary text-pretty">
          No email? Check your spam folder.
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <button
            className="cursor-pointer underline disabled:opacity-50"
            disabled={resending}
            onClick={handleResend}
            type="button"
          >
            {resending ? "Sending…" : "Send a new code"}
          </button>
          <button
            className="cursor-pointer underline"
            onClick={onBack}
            type="button"
          >
            Use another email
          </button>
        </div>
        {widget}
        <output className="text-ink-secondary">{notice}</output>
      </div>
    </>
  );
}
