/**
 * Text as search compares it: lower case, without accents or apostrophes, and with every other
 * mark a space. So "arcteryx" finds "Arc'teryx" and "garcons" finds "Garçons".
 */
export const searchText = (text: string): string =>
  text
    .normalize("NFKD")
    .replaceAll(/[\p{M}'’`]/gu, "")
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const MAX_WORDS = 8;

/** The words of a query. A result has to contain each of them. */
export const searchWords = (query: string): string[] =>
  searchText(query)
    .split(" ")
    .filter((word) => word !== "")
    .slice(0, MAX_WORDS);
