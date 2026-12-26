import { relationId } from "@/lib/relations";

interface CategoryDoc {
  id: string;
  slug: string;
  name: string;
  parent?: string | { id: string } | null;
}

/** A Category as a filter option, with the Categories under it. */
export interface CategoryNode {
  value: string;
  label: string;
  children: CategoryNode[];
}

/** The Categories under `parentId`, or the whole hierarchy from its top level. */
export function categoryTree(
  docs: readonly CategoryDoc[],
  parentId?: string
): CategoryNode[] {
  return docs.flatMap(({ id, slug, name, parent }) =>
    relationId(parent) === parentId
      ? [{ value: slug, label: name, children: categoryTree(docs, id) }]
      : []
  );
}

/** The IDs of a Category and of every Category under it, however deep. */
export function categoryAndDescendants(
  docs: readonly CategoryDoc[],
  id: string
): string[] {
  const found = new Set([id]);

  // A Set also visits what is added to it on the way, and never the same Category twice
  for (const ancestor of found) {
    for (const doc of docs) {
      if (relationId(doc.parent) === ancestor) {
        found.add(doc.id);
      }
    }
  }

  return [...found];
}

/** Every Category in the hierarchy, each followed by the ones under it. */
export const flattenCategories = (
  nodes: readonly CategoryNode[]
): CategoryNode[] =>
  nodes.flatMap((node) => [node, ...flattenCategories(node.children)]);

/** The Categories leading to `value`, itself last. Empty when there is no such Category. */
export function categoryPath(
  nodes: readonly CategoryNode[],
  value: string | undefined
): CategoryNode[] {
  for (const node of nodes) {
    if (node.value === value) {
      return [node];
    }

    const below = categoryPath(node.children, value);

    if (below.length > 0) {
      return [node, ...below];
    }
  }

  return [];
}
