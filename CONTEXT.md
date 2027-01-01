# Shop

A small curated reseller of second-hand fashion and streetwear. Staff source, list and ship every piece; customers only buy.

## Language

### People

**Staff**: A person who runs the shop: sources, lists and ships pieces. Either an Admin or an Editor. _Avoid_: Seller, vendor, team member

**Admin**: Staff who also manage other people's access and the shop's settings.

**Editor**: Staff without an Admin's powers over people's access and settings.

**Customer**: A person who buys from the shop, identified by their email address, with or without an Account. Customers never sell to it or through it. _Avoid_: User, buyer, client, member

**Account**: A Customer's optional sign-in, holding every Order placed with their email address, including Orders placed as a Guest before they signed up. _Avoid_: Profile, user

**Shipping Address**: Where an Order goes and to whom. Its country decides the Shipping Rate. An Account can keep one, which fills in the next Checkout; changing it never alters an Order already placed. _Avoid_: Delivery address

**Invoice Address**: Who an Order is invoiced to, when that isn't its Shipping Address. An Account can keep one too. _Avoid_: Billing address

**Guest**: A Customer buying without an Account. They manage an Order through a private link in its confirmation email. _Avoid_: Anonymous user

### Catalogue

**Piece**: One physical, one-of-a-kind garment or accessory the shop sells. A Piece is its own listing; there are no variants or stock counts. Near-identical units are listed as separate Pieces. _Avoid_: Product, item, listing, SKU, variant

#### Describing a Piece

**Brand**: A label that made a Piece, from a Staff-managed list. A collaboration is simply a Piece with several Brands. _Avoid_: Label, designer, maker, collab

**Category**: The one kind of garment or accessory a Piece is (for example Jackets, Tees, Sneakers), from a short fixed hierarchy (for example Outerwear > Jackets). Browsing a Category shows the Pieces of every Category under it too. _Avoid_: Type, department

**Style**: An aesthetic a Piece belongs to (for example gorpcore, techwear, workwear), from a Staff-managed list. A Piece can have several. _Avoid_: Tag, vibe, aesthetic

**Season**: The brand's release a Piece came from, as a year and SS or AW (for example 2026AW). Optional. _Avoid_: Collection, drop, release

**Era**: The broad period a Piece is from (for example 90s, Y2K), for Pieces that cannot be dated to a Season. Optional. _Avoid_: Decade, vintage year

**Size Label**: The size as printed on the Piece's tag (for example M, 32/32, EU 43). _Avoid_: Size

**Measurements**: The Piece's actual dimensions in centimetres (for example pit to pit, length), which matter more than its Size Label.

**Measurement Name**: What a measurement is of (for example pit to pit, length, brim), from a Staff-managed list.

**Condition**: How worn a Piece is, on a fixed scale (Deadstock, Like new, Good, Worn), with a free-text note on any flaws. _Avoid_: Grade, quality

**Fit**: Who a Piece is cut for: Menswear, Womenswear or Unisex. _Avoid_: Gender

#### Pricing

**Price**: The one amount, in the Base Currency, that Staff set for a Piece. Every amount a Customer sees in another currency is derived from it. _Avoid_: Base price, list price

**Cost**: What the shop paid to acquire a Piece. Recorded by Staff for the Margin Scheme; never shown to Customers. _Avoid_: Purchase price, buy price

**Margin Scheme**: The VAT treatment the shop uses (German _Differenzbesteuerung_): VAT is owed only on the difference between a Piece's sale amount and its Cost, and is never shown separately to Customers. Every Price is final. _Avoid_: Margin tax, VAT-inclusive pricing

**Price Reduction**: Staff lowering a Piece's Price. There are no discount codes or sales; a reduction is the only way a Piece gets cheaper. _Avoid_: Discount, sale, markdown, promo

**Previous Price**: The struck-through price shown beside a reduced Piece: by law, its lowest Price in the 30 days before the reduction. _Avoid_: Was price, original price, RRP

**Base Currency**: EUR: the currency every Price is set in and the shop accounts in.

**Exchange Rate**: A fixed ratio from the Base Currency to another currency, maintained by Staff rather than pulled from a market feed. _Avoid_: FX rate, conversion

**Converted Price**: A Price expressed in another currency through its Exchange Rate and rounded to a clean amount. It is fixed when a Checkout starts; the Customer pays exactly this amount. _Avoid_: Local price, display price

**Drop**: A named batch of Pieces released together at an announced time, when all of them move from Scheduled to Available at once. Optional: Staff can also publish a single Piece straight from Draft to Available. _Avoid_: Release, launch, collection, Season

**Drop Limit**: An optional cap, set per Drop, on how many of its Pieces one Customer may buy. Unset by default. _Avoid_: Purchase limit, quota

**Drop Reminder**: An explicit opt-in by an email address, with or without an Account, to be emailed when one Drop is released. _Avoid_: Notification, subscription, alert, wishlist

**Subscriber**: An email address, with or without an Account, that signed up for the shop's news and confirmed it by email. They get the Newsletter and Drop Announcements until they unsubscribe. _Avoid_: Contact, member

**Drop Announcement**: A marketing email telling Subscribers about a Drop before it is released. Staff decide when it is sent, at most once per Drop. Unlike a Drop Reminder, it isn't tied to one Drop's opt-in. _Avoid_: Drop notification

#### Piece states

A Piece is always in exactly one of these states:

**Draft**: Being prepared by Staff; Customers cannot see it.

**Scheduled**: Part of a Drop that has not been released yet. Customers can see it, with its Price, but cannot buy it.

**Available**: Listed and buyable.

**Held**: Under a Checkout's Hold. Customers see it as reserved and cannot buy it.

**Sold**: Bought through an Order. It stays visible as part of the shop's archive, without its price and without a way to buy it.

**Retired**: Off sale for good without a current Order: sold elsewhere, damaged, lost, or returned in a state unfit to sell again. Like a Sold Piece, it stays visible without its price and without a way to buy it. _Avoid_: Withdrawn, archived, deleted

### Buying

**Cart**: The Pieces a Customer intends to buy. Putting a Piece in a Cart reserves nothing. _Avoid_: Basket, bag

**Checkout**: One attempt by a Customer to pay for every Piece in their Cart. It holds all of those Pieces or none of them, and ends when the payment succeeds, the Customer abandons it or its Hold expires. A Customer has at most one active Checkout; starting another abandons the first. _Avoid_: Session, payment attempt

**Hold**: A short, time-limited claim a Checkout places on all of its Pieces at once so that no one else can buy them. It ends when the payment succeeds or the time runs out, releasing every Piece together. _Avoid_: Lock, reservation

**Order**: What a Checkout becomes once its payment succeeds: the record that a Customer bought particular Pieces, in which currency, for what amount per Piece, plus the Shipping Rate, and at which Exchange Rate. Later rate changes never alter it. _Avoid_: Purchase, sale, transaction

**Cancellation Window**: The first hour after an Order is paid, during which the Customer may cancel it themselves for a full refund. Staff do not pack an Order inside it. _Avoid_: Grace period, cooling-off period

An Order is always in exactly one of these states:

**Paid**: Payment succeeded and the Cancellation Window is still open.

**Confirmed**: The Cancellation Window has closed. The Order is locked: the Customer can no longer change or cancel it, and Staff may pack it.

**Shipped**: Every one of its Pieces is in a Shipment that has been sent with a tracking number. Until then, an Order whose Pieces have only partly left stays Confirmed.

**Delivered**: Every one of its Shipments has reached the Customer.

**Cancelled**: Stopped before any of its Shipments was sent, by the Customer inside the Cancellation Window or by Staff, and fully refunded. Its Pieces become Available again, or Retired if they cannot be sold. An Order is Cancelled from the moment its Cancellation starts, even while the refund is still outstanding.

**Cancellation**: The stopping of one Order: who cancelled it and why, where Staff sent each Piece, and how far it has got. It is complete only once the Customer is refunded, every Piece is Available or Retired, and the Customer has been told. Until then, cancelling again, by anyone and even after the Cancellation Window has closed, finishes it the way it began rather than starting over, and the shop finishes it on its own if nobody does. A Piece that another Order has bought in the meantime stays with that Order. _Avoid_: Refund, void

**Withdrawal**: A Customer's statutory right to withdraw from the purchase of some or all of an Order's Pieces without giving a reason, until 14 days after the day its last Shipment was delivered, and the record of one such decision: which Pieces, when the shop was told, when they came back and what was refunded. The Customer sends it on the website, or tells the shop another way and Staff record it. The shop confirms its receipt at once, which doesn't mean that Staff have checked it. While the Cancellation Window is open, the Customer cancels instead. If the Order hasn't left yet, Staff stop it with a Cancellation. The shop discourages it: the Customer pays return postage and any loss in value is deducted. Each returned Piece becomes Available or Retired. _Avoid_: Return, refund, revocation

### Shipping

**Shipping Zone**: A group of destination countries that share one Shipping Rate, configured by Staff (for example Germany, EU, UK, rest of world). Staff can turn one off: the shop then doesn't ship to its countries, not even as part of the rest of the world, while Checkouts already started and Orders already placed go on as before. One that a Checkout or an Order has used can't be deleted, only turned off. _Avoid_: Region, area

**Shipping Rate**: The flat amount, in the Base Currency, charged once per Order for delivery to a Shipping Zone, regardless of how many Pieces it holds or how many Shipments it takes. Converted like a Price. _Avoid_: Postage, delivery fee

**Shipment**: One parcel carrying some of an Order's Pieces to the Customer, with the carrier and tracking number Staff enter once it is sent. An Order has one or more Shipments, and each of its Pieces travels in exactly one of them, so it never has more Shipments than Pieces. _Avoid_: Delivery, package, parcel

**Destination**: The country a visitor wants Orders shipped to, which they can set before they buy. It is always a country the shop ships to. Until they choose one, it is the country their connection comes from, or none if the shop doesn't ship there. It starts off the Cart's country, unless the Customer's Account keeps a Shipping Address in a country the shop ships to, and prices show in its currency until the visitor chooses one, which no change of Destination then alters; the Order's address decides the Shipping Rate. _Avoid_: Location, region

Import duties and taxes outside the EU are paid by the Customer on arrival; the shop never collects them.

### Support

**Conversation**: One chat between a visitor and the shop, answered by the Assistant or by Staff. Anyone can start one, with or without an Account. _Avoid_: Ticket, thread, session, live chat

**Assistant**: The AI that answers in a Conversation. It knows what the shop publishes and can read the Orders of a Customer who is signed in, but it never changes anything: it can't cancel an Order, place a Hold or start a Withdrawal. _Avoid_: Agent, bot

**Takeover**: Staff taking a Conversation over from the Assistant, or from another Staff member. The Assistant stops at once, even in the middle of an answer, and stays silent until Staff hand the Conversation back or close it; it never resumes on its own. One Staff member handles a Conversation at a time, and the visitor always sees whether a person or the Assistant is answering. _Avoid_: Escalation, cut-in, agent mode

**Staff Request**: A visitor asking for a person in a Conversation. The Assistant can offer it, but only the visitor makes it. From then on the Assistant is silent and the Conversation waits for a Takeover, however long that takes, unless the visitor cancels the request first. _Avoid_: Escalation, handoff, ticket

**FAQ**: A question visitors ask and its answer, written by Staff, for what no other page of the shop says. The Assistant answers from it. _Avoid_: Help article, knowledge base, macro

### Site

**Site Settings**: What the shop is called and how it introduces itself: its name, tagline, description, footer text and contact address. Only an Admin changes them.

**Legal Page**: One of the texts the law asks the shop to publish: the Imprint, Privacy Policy, Terms & Conditions and Right of Withdrawal. There is exactly one of each, written by an Admin. Customers see it, and the footer links to it, once it has been saved. _Avoid_: Static page, CMS page

**Cookie Consent**: What a visitor allows cookies for, by category: functional, analytics and marketing. Until they choose, all three count as refused. Necessary cookies need no consent. The choice belongs to the browser, not to an Account.

### Journal

**Journal**: The shop's own writing: every published Article, newest first. _Avoid_: Blog, news, magazine

**Article**: Something Staff write for the Journal, to present Pieces or to teach Customers about sourcing, sizing or care. Customers see it once it is published and its publish date has come. _Avoid_: Post, story, page

**Article Category**: What an Article is about (for example Care, Sizing), from a Staff-managed hierarchy. Unrelated to the Category of a Piece. _Avoid_: Topic, tag

**Mention**: A Piece an Article refers to, in a sentence or as a card. It always shows the Piece as it is now, so a Piece that has since been Sold reads as Sold; a Draft is left out. _Avoid_: Embed, product link

**Newsletter**: An occasional marketing email with a note from Staff, selected Pieces and Articles, sent to Subscribers. _Avoid_: Mailing, campaign
