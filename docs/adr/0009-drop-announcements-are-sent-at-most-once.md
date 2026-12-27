# Send Drop Announcements at most once, from our own schedule

A Drop Announcement goes to every Subscriber as a Resend Broadcast. Resend has no idempotency keys for Broadcasts, so repeating a request after a timeout could email everyone twice. A second email costs more than a missing one, so each announcement is claimed in one write before Resend is contacted. The Broadcast is created as a draft and then sent. If sending fails, we delete it: Resend only deletes a Broadcast it hasn't sent, so a successful delete proves nobody got it and the claim is released. Otherwise the claim stays, and Staff have to check Resend before they can clear it.

This is the opposite of Drop Reminders (ADR 0005), where a rare duplicate to one address is better than none.

Scheduled announcements wait in our database rather than in Resend. The email then shows the Drop as it is when it is sent, and cancelling needs no request that could fail. Each one records the release time Staff approved, and isn't sent once the Drop's release time differs. This is checked when it is claimed, and again once the email is rendered.

We write to D1 directly instead of going through Payload. Its `update` with a `where` looks up the matching rows first and then updates each by ID, so two overlapping runs could both claim the same announcement. We also considered Payload's Jobs Queue. It claims jobs atomically, but a claim expires, so a job interrupted while sending would run again. That is right for work that is safe to repeat, and wrong here. It would also still need our Cron trigger to run it.
