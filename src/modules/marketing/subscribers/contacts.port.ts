/** The list the shop's news is sent to. */
export interface NewsContacts {
  /** Adds an address, or takes back its unsubscribe. */
  subscribe: (email: string) => Promise<void>;
  remove: (email: string) => Promise<void>;
}
