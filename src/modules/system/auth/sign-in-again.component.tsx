import { useTransition } from "react";

import { useSessionChange } from "@/hooks/use-session-change";

import { authClient } from "./auth-client";

/** Shown while the last sign-in is too old to change how the Account is signed in to. */
export function SignInAgain() {
  const changeSession = useSessionChange();
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      await authClient.signOut();
      await changeSession("/sign-in?redirect=%2Faccount%2Fsecurity");
    });
  }

  return (
    <div className="border-hairline bg-surface-subtle flex flex-col items-start gap-4 border p-5 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-ink-secondary max-w-[58ch] text-sm text-pretty">
        You signed in more than a day ago. To keep your Account safe, sign in
        again before you change your email address, disconnect Google or delete
        your Account.
      </p>
      <button
        className="btn-secondary btn-sm shrink-0"
        disabled={pending}
        onClick={handleClick}
        type="button"
      >
        {pending ? "Signing out…" : "Sign In Again"}
      </button>
    </div>
  );
}
