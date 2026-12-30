/** Some words of a message, and the page of the shop they lead to, if any. */
export interface MessagePart {
  text: string;
  path: string | null;
}

// Only pages of the shop, whatever the Assistant writes
const LINK = /\[(?<label>[^\]\n]+)\]\((?<path>\/(?!\/)[^\s)]*)\)/gu;

/** A message with the links in it, which look like `[Name](/path)`. */
export function messageParts(text: string): MessagePart[] {
  const parts: MessagePart[] = [];
  let end = 0;

  for (const { 0: link, groups, index } of text.matchAll(LINK)) {
    parts.push(
      { text: text.slice(end, index), path: null },
      { text: groups?.label ?? "", path: groups?.path ?? null }
    );
    end = index + link.length;
  }

  parts.push({ text: text.slice(end), path: null });

  return parts.filter((part) => part.text !== "");
}
