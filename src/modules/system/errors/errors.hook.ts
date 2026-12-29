import type { AfterErrorHook } from "payload";
import { APIError } from "payload";
import { prettifyError, ZodError } from "zod";

import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

/**
 * The error that started it. A failed query's own message is its SQL and the values saved, which
 * can be secret, while its cause says what the database refused.
 */
const rootCause = (error: Error): Error =>
  error.cause instanceof Error ? rootCause(error.cause) : error;

/**
 * Tells Staff what went wrong, which the admin panel shows in its toast. Payload answers an
 * unexpected error with "Something went wrong.", and everyone else still gets only that.
 */
export const explainErrorToStaff: AfterErrorHook = ({ error, req }) => {
  // Payload already shows the message of a public error, along with the fields it's about
  const isShown = error instanceof APIError && error.isPublic;

  // An empty result keeps Payload's answer
  if (isShown || !hasRole(req.user, ...STAFF_ROLES)) {
    return {};
  }

  const cause = rootCause(error);

  const message =
    cause instanceof ZodError ? prettifyError(cause) : cause.message;

  return message === "" ? {} : { response: { errors: [{ message }] } };
};
