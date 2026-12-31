/** One paragraph, list or heading of a text. */
export interface TextBlock {
  text: string;
  isHeading: boolean;
}

/** About 300 tokens: enough to answer from, and several fit into one question to the model. */
const MAX_LENGTH = 1200;

/** Shorter sections share a passage with the next one. */
const MIN_LENGTH = 400;

/** A paragraph longer than a whole passage, cut between sentences. */
function cut(text: string): string[] {
  const parts: string[] = [];

  for (const sentence of text.split(/(?<=[.!?])\s+/u)) {
    const last = parts.at(-1);

    if (last === undefined || last.length + sentence.length >= MAX_LENGTH) {
      parts.push(sentence);
    } else {
      parts[parts.length - 1] = `${last} ${sentence}`;
    }
  }

  return parts;
}

/**
 * Splits a text into passages to be found one by one. Each starts with the title and the heading it
 * is under, so it can be understood alone.
 */
export function splitText(
  title: string,
  blocks: readonly TextBlock[]
): string[] {
  const passages: string[] = [];
  let heading: string | null = null;
  /** The heading a passage goes on under, after the one before it was full. */
  let above: string[] = [];
  let lines: string[] = [];
  let length = 0;

  const finish = () => {
    if (length > 0) {
      passages.push([title, ...above, ...lines].join("\n"));
    }

    above = heading === null ? [] : [heading];
    lines = [];
    length = 0;
  };

  for (const { isHeading, text } of blocks) {
    if (isHeading) {
      if (length >= MIN_LENGTH) {
        finish();
      }

      if (length === 0) {
        above = [];
      }

      heading = text;
      lines.push(text);
    } else {
      for (const part of cut(text)) {
        if (length > 0 && length + part.length > MAX_LENGTH) {
          finish();
        }

        lines.push(part);
        length += part.length;
      }
    }
  }

  finish();

  return passages;
}
