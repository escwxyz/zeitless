"use client";

import {
  EmailField,
  Form,
  FormSubmit,
  PasswordField,
  useTranslation,
} from "@payloadcms/ui";
import { email } from "payload/shared";

import { useAuthSubmit } from "@/hooks/use-auth-submit";

import { authClient } from "./auth-client";
import { signInSchema } from "./auth.schema";
import { adminRedirect, AdminGoogleSignIn } from "./google-sign-in.admin";

import styles from "./admin-auth.module.css";

/** Payload's login view hides its own form when the local strategy is off; this replaces it. */
export function AdminSignIn({ googleError }: { googleError?: string }) {
  const { t } = useTranslation();

  const { onSubmit, pending } = useAuthSubmit(async (data) => {
    const input = signInSchema.safeParse(data);

    if (!input.success) {
      return t("error:correctInvalidFields");
    }

    const result = await authClient.signIn.email(input.data);

    if (result.error) {
      return result.error.message ?? t("error:unknown");
    }

    // A full load, so the admin panel renders on the server with the new session cookie
    window.location.assign(adminRedirect());

    return null;
  });

  return (
    <>
      <Form className={styles.form} disabled={pending} onSubmit={onSubmit}>
        <div className={styles.fields}>
          <EmailField
            field={{
              name: "email",
              admin: { autoComplete: "email" },
              label: t("general:email"),
              required: true,
            }}
            path="email"
            validate={email}
          />
          <PasswordField
            autoComplete="current-password"
            field={{
              name: "password",
              label: t("general:password"),
              required: true,
            }}
            path="password"
          />
        </div>
        <div className={styles.actions}>
          <FormSubmit disabled={pending} size="large">
            {t("authentication:login")}
          </FormSubmit>
        </div>
      </Form>
      <AdminGoogleSignIn error={googleError} />
    </>
  );
}
