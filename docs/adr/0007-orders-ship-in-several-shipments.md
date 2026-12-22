# Orders ship in several Shipments

An Order used to hold one Shipment: one carrier, one tracking number, one sent and one delivered date, stored on the Order. Pieces of one Order can be stored in different places, or need their own parcel, so Staff could only report one of several parcels, and the Order became Shipped and then Delivered after the first one. The 14-day Withdrawal period then started too early.

Shipments are now their own collection. Each Shipment carries one or more of its Order's Pieces, and each Piece travels in exactly one Shipment, so an Order never has more Shipments than Pieces. The Customer still pays one Shipping Rate per Order: splitting an Order is the shop's choice.

A Shipment counts once its `sentAt` is recorded. D1 records it in one conditional write, only while the Order is Confirmed and none of the Shipment's Pieces is outside the Order or in another sent Shipment, so of two Shipments racing for one Piece exactly one is sent. The same batch moves the Order to Shipped once every Piece is in a sent Shipment, and delivering the last Shipment moves it to Delivered. There is no state for a partly shipped Order: it stays Confirmed, and the admin and the Order page show what is still to be sent. A Shipment the write refuses is deleted.

Staff can cancel an Order only while none of its Shipments has been sent. The cancelling write checks this itself, so a Shipment sent at the same moment can't be refunded. Cancelling only the Pieces not yet sent is out of scope.

The Withdrawal period runs from the day the last Shipment was delivered (§356(2) Nr. 1 b BGB, to be confirmed by the shop's lawyer together with the withdrawal notice).

The migration turns each Order's single Shipment into one Shipment holding all of its Pieces. It adds and drops columns only, never rebuilding `orders`, because on D1 dropping a table runs the cascades of every table that references it.
