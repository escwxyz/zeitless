/**
 * Reads as a visitor. The Local API overrides access unless told not to; with this, Payload's
 * access rules decide what comes back. No user is passed, so Staff get what a Customer gets.
 */
export const asVisitor = { overrideAccess: false } as const;
