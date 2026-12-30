/**
 * The error that started it. A failed query's own message is its SQL and the values saved, which
 * can be secret, while its cause says what the database refused.
 */
export const rootCause = (error: Error): Error =>
  error.cause instanceof Error ? rootCause(error.cause) : error;
