# One Durable Object per Conversation owns its messages and decides who answers

A visitor, Staff and the Assistant write in the same Conversation, and a Takeover has to silence the Assistant at once, even in the middle of an answer. One Durable Object per Conversation therefore holds its messages and whether the Assistant or a Staff member may answer. Everything passes through it, so a Takeover and an answer can't race. The objects are created in the EU jurisdiction, like D1 and R2.

TanStack AI's own WebSocket helpers run one Assistant answer per visitor message and leave pushes from the server to the app. We keep `useChat` and `chat()` but put our own connection between them, which also carries Staff messages. It uses the WebSocket Hibernation API, so an idle chat isn't billed for running time.

D1 only gets a summary for the lists Staff see: status, email address, Account and time of the last message. The messages aren't copied there, so there is one place to delete them from. A Conversation is deleted 90 days after its last message, or sooner by Staff.

## Consequences

- Staff can't search the text of messages across Conversations.
- The summary can be briefly behind the Conversation. The Durable Object writes it again if that fails. So the summary only helps to find a Conversation: the Durable Object itself decides whether a visitor may open it.
- Workers AI has no EU-only option that we could find, so the model may process messages outside the EU. AI Gateway doesn't log their text.
