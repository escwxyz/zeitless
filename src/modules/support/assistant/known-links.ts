import { STAFF_MARK } from "./instructions";

const LINK = /\[(?<label>[^\]\n]+)\]\((?<path>[^\s)]*)\)/gu;

/** The beginning of a link that is still being written. */
const UNFINISHED = /\[[^\]\n]*(?:\](?:\([^\s)]*)?)?$/u;

/** Whether a text links to a path. */
export const linksTo = (text: string, path: string) =>
  text.includes(`](${path})`);

/**
 * Passes an answer on without the links the Assistant made up, of which only the words stay. A link
 * comes in one piece, so nobody sees half of one.
 *
 * @yields {string} The answer, piece by piece.
 */
export async function* withKnownLinks(
  deltas: AsyncIterable<string>,
  isKnown: (path: string) => boolean
): AsyncGenerator<string> {
  let held = "";

  const checked = (text: string) =>
    text
      .replaceAll(LINK, (link: string, label: string, path: string) =>
        isKnown(path) ? link : label
      )
      // Only Staff may sign as Staff
      .replaceAll(STAFF_MARK, "");

  for await (const delta of deltas) {
    held += delta;
    const { index = held.length } = UNFINISHED.exec(held) ?? {};
    const ready = checked(held.slice(0, index));
    held = held.slice(index);

    if (ready !== "") {
      yield ready;
    }
  }

  if (held !== "") {
    yield checked(held);
  }
}
