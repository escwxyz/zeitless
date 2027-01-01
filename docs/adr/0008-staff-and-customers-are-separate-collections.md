# Staff and Customers are separate collections with separate logins

Staff are `users` and sign in to `/admin` with Payload's own login. Customers are `customers` and sign in on the storefront through Better Auth, with an emailed code or Google. They used to share `users`, told apart by a role, and the first account of all became the admin. One wrong role value made a Customer Staff, and on a new deployment the first Customer would have been the admin.

## Consequences

- Nothing on the storefront can create Staff. While there are none, `/admin` offers to create the first. After that only an Admin does, in the Users collection, and the shop emails each one a link to choose their password.
- `customers` isn't a Payload auth collection. Payload tries custom strategies before its own login, so in a browser signed in as both, the Customer would have hidden the Staff member and locked them out of `/admin`. `req.user` is therefore always Staff, and the storefront's server functions ask Better Auth who the Customer is.
- Payload's REST API shows Orders and Shipments to Staff only. Customers read theirs through server functions.
- Customers have no password, so there is none to reset. Their email address takes its place: changing it needs a code sent to the new address and a sign-in from the last 24 hours, and the old address is told. Disconnecting Google and deleting the Account need a recent sign-in too.
- Deleting an Account keeps its Orders, without the Account.
- Staff can't sign in with Google.
- The same person can be Staff and a Customer with one email address. The two have nothing to do with each other.
