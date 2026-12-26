"use client";

import { Button, toast } from "@payloadcms/ui";
import { getSafeRedirect } from "payload/shared";
import { useTransition } from "react";

import { googleErrorMessage, startGoogleSignIn } from "./google-sign-in";

import styles from "./admin-auth.module.css";

/** Where to go after signing in: the login page's `?redirect=`, if it is safe. */
export function adminRedirect(): string {
  return getSafeRedirect({
    fallbackTo: "/admin",
    redirectTo:
      new URLSearchParams(window.location.search).get("redirect") ?? "",
  });
}

/** Signs in to the admin panel with Google. Only the first user may sign up here. */
export function AdminGoogleSignIn({
  error,
  requestSignUp = false,
}: {
  /** The code a failed attempt returned with */
  error?: string;
  requestSignUp?: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const redirect = adminRedirect();

      const message = await startGoogleSignIn({
        callbackURL: redirect,
        errorCallbackURL: `/admin/login?${new URLSearchParams({ redirect }).toString()}`,
        requestSignUp,
      });

      if (message !== null) {
        toast.error(message);
      }
    });
  }

  return (
    <div className={styles.google}>
      {error === undefined ? null : (
        <p role="alert">{googleErrorMessage(error)}</p>
      )}
      <Button
        buttonStyle="secondary"
        disabled={pending}
        onClick={handleClick}
        size="large"
        type="button"
      >
        Continue with Google
      </Button>
    </div>
  );
}
