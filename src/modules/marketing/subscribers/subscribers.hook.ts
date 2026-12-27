import type { CollectionBeforeDeleteHook } from "payload";

import { newsContacts } from "./contacts.resend";

/** Erases a Subscriber from Resend first, so a failure there keeps them here to try again. */
export const removeContact: CollectionBeforeDeleteHook = async ({
  id,
  req,
}) => {
  const contacts = newsContacts();

  if (contacts === null) {
    return;
  }

  const { email } = await req.payload.findByID({
    collection: "subscribers",
    id,
    select: { email: true },
    overrideAccess: true,
    req,
  });

  await contacts.remove(email);
};
