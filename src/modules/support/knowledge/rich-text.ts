import type {
  ArticleContent,
  ArticleNode,
} from "@/modules/marketing/articles/article-content";

import type { TextBlock } from "./passages";

function nodeText(node: ArticleNode): string {
  if (node.type === "text") {
    return node.text;
  }

  if (node.type === "linebreak") {
    return "\n";
  }

  if (node.type === "inlineBlock") {
    return node.fields.text;
  }

  if (node.type === "block") {
    const { fields } = node;

    if (fields.blockType === "callout") {
      return `${fields.title}: ${fields.text}`;
    }

    return (
      (fields.blockType === "photo" ? fields.caption : fields.heading) ?? ""
    );
  }

  if (node.type === "list") {
    return node.children.map((item) => `- ${nodeText(item)}`).join("\n");
  }

  return "children" in node ? node.children.map(nodeText).join("") : "";
}

/** What an Article or a Legal Page says, without its layout. */
export const textBlocks = (content: ArticleContent): TextBlock[] =>
  content.root.children.flatMap((node) => {
    const text = nodeText(node).trim();

    return text === "" ? [] : [{ text, isHeading: node.type === "heading" }];
  });
