/** The list the shop's news is sent to. */
export interface NewsContacts {
  /** Adds an address, or takes back its unsubscribe, from all of the news or a part of it. */
  subscribe: (email: string) => Promise<void>;
  remove: (email: string) => Promise<void>;
}
