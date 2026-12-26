"use client";

import {
  ConfirmPasswordField,
  EmailField,
  Form,
  FormSubmit,
  PasswordField,
  TextField,
  useTranslation,
} from "@payloadcms/ui";
import type { PasswordFieldValidation } from "payload";
import { email, password } from "payload/shared";

import { useAuthSubmit } from "@/hooks/use-auth-submit";

import { authClient } from "./auth-client";
import { signUpSchema } from "./auth.schema";
import { AdminGoogleSignIn } from "./google-sign-in.admin";

import styles from "./admin-auth.module.css";

/** Better Auth's minimum, checked in the form as well */
const PASSWORD_MIN_LENGTH = 8;

// `PasswordField` ignores `field.minLength` unless it is handed a validator that applies it
const validatePassword: PasswordFieldValidation = async (value, options) =>
  await password(value, { ...options, minLength: PASSWORD_MIN_LENGTH });

/**
 * Stands in for Payload's create-first-user view, which needs the local strategy. Better Auth
 * makes the first account an admin (see `databaseHooks` in `auth.server.ts`).
 */
export function AdminCreateFirstUser({
  googleError,
}: {
  googleError?: string;
}) {
  const { t } = useTranslation();

  const { onSubmit, pending } = useAuthSubmit(async (data) => {
    const input = signUpSchema.safeParse(data);

    if (!input.success) {
      return t("error:correctInvalidFields");
    }

    const result = await authClient.signUp.email(input.data);

    if (result.error) {
      return result.error.message ?? t("error:unknown");
    }

    // A full load, so the admin panel renders on the server with the new session cookie
    window.location.assign("/admin");

    return null;
  });

  return (
    <>
      <div className={styles.header}>
        <h1>{t("general:welcome")}</h1>
        <p>{t("authentication:beginCreateFirstUser")}</p>
      </div>
      <Form className={styles.form} disabled={pending} onSubmit={onSubmit}>
        <div className={styles.fields}>
          <TextField
            field={{
              name: "name",
              admin: { autoComplete: "name" },
              label: t("general:name"),
              required: true,
            }}
            path="name"
          />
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
            autoComplete="new-password"
            field={{
              name: "password",
              label: t("authentication:newPassword"),
              required: true,
            }}
            path="password"
            validate={validatePassword}
          />
          <ConfirmPasswordField />
        </div>
        <div className={styles.actions}>
          <FormSubmit disabled={pending} size="large">
            {t("authentication:createFirstUser")}
          </FormSubmit>
        </div>
      </Form>
      <AdminGoogleSignIn error={googleError} requestSignUp />
    </>
  );
}
