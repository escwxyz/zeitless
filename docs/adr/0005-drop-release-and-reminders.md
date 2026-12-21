# Publish Drops atomically and retry Drop Reminders separately

A Drop is released when its Scheduled Pieces become Available together. D1 updates the Pieces and the Drop timestamp in one batch. If either statement fails, the next scheduled run still sees the Drop as due. A direct release also respects the announced time.

Every scheduled run looks for unsent Drop Reminders on released Drops, even when no new Drop was published. It claims up to 25 rows in one write before contacting the email Queue. Overlapping runs claim different rows. A failed enqueue clears its claim for the next run. A crashed run leaves a claim that expires after five minutes. These bounds trade reminder latency for predictable work per run.

The Queue owns delivery after acceptance. The reminder's sentAt records that handoff. If the Worker stops between Queue acceptance and recording sentAt, a later run can send a duplicate. Apply the reminder claim migration before starting this scheduler.
