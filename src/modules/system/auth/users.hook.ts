import { env } from "cloudflare:workers";
import type { CollectionAfterChangeHook, FieldHook } from "payload";

import type { User } from "@/payload-types";

import type { Role } from "./roles";
import { resetPasswordUrl } from "./users.server";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Somebody has to be able to create the others, whatever the first-user form was sent. */
export const firstUserIsAdmin: FieldHook<User, Role | undefined> = async ({
  operation,
  req,
  value,
}) => {
  if (operation !== "create") {
    return value;
  }

  const { totalDocs } = await req.payload.count({
    collection: "users",
    overrideAccess: true,
    req,
  });

  return totalDocs === 0 ? "admin" : value;
};

/** Emails a user an admin created a link to choose their own password. */
export const inviteUser: CollectionAfterChangeHook<User> = async ({
  doc,
  operation,
  req,
}) => {
  // The first user, who creates themselves, has nobody signed in behind the request
  if (operation !== "create" || !req.user) {
    return;
  }

  try {
    const token = await req.payload.forgotPassword({
      collection: "users",
      data: { email: doc.email },
      disableEmail: true,
      expiration: DAY_MS,
      req,
    });

    await env.EMAILS.send({
      kind: "staff-password",
      to: doc.email,
      url: resetPasswordUrl(token),
      invited: true,
    });
  } catch (error) {
    // The account exists by now. They can still use "Forgot password".
    console.error("Could not invite", doc.id, error);
  }
};
