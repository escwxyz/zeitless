/** Changing how an Account is signed in to, or deleting it, takes a sign-in no older than this. */
export const RECENT_SIGN_IN_SECONDS = 24 * 60 * 60;

export const isRecentSignIn = (signedInAt: Date | string, now = new Date()) =>
  now.getTime() - new Date(signedInAt).getTime() <
  RECENT_SIGN_IN_SECONDS * 1000;
