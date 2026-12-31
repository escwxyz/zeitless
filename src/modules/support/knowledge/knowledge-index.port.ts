export interface IndexedPassage {
  id: string;
  text: string;
}

/** An index that finds passages by what they mean, or a fake in tests. */
export interface KnowledgeIndex {
  /** Adds passages, or replaces those with the same ID. */
  put: (passages: readonly IndexedPassage[]) => Promise<void>;
  remove: (ids: readonly string[]) => Promise<void>;
  /** The IDs of the passages closest to a query, closest first. */
  nearest: (query: string) => Promise<string[]>;
}
