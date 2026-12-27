"use client";

import { Button, toast, useDocumentInfo } from "@payloadcms/ui";
import { useEffect, useState, useTransition } from "react";
import { z } from "zod";

import { DAY_MS, MINUTE_MS } from "@/lib/clock";

import styles from "./drop-announcement.module.css";

const announcementData = z.object({
  status: z.enum([
    "none",
    "scheduled",
    "moved",
    "sending",
    "unknown",
    "sent",
    "closed",
  ]),
  releaseAt: z.string(),
  sendAt: z.string().nullable(),
  sentAt: z.string().nullable(),
});

type Announcement = z.infer<typeof announcementData>;

const failure = z.object({ message: z.string() });

const localTime = (iso: string | null) =>
  iso === null
    ? ""
    : new Date(iso).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });

/** A moment as a `datetime-local` input holds it: in the reader's time zone, without saying so. */
function inputTime(ms: number) {
  const offset = new Date(ms).getTimezoneOffset() * MINUTE_MS;

  return new Date(ms - offset).toISOString().slice(0, 16);
}

const statusTexts = ({
  sendAt,
  sentAt,
}: Announcement): Record<Announcement["status"], string> => ({
  none: "Not announced yet. It goes to every Subscriber, once.",
  scheduled: `Will be sent to every Subscriber on ${localTime(sendAt)} (your time), with the Drop as it is then.`,
  moved:
    "The release time changed since this was scheduled, so it won't be sent. Schedule it again or cancel it.",
  sending: "Being sent.",
  unknown:
    "Sending was interrupted. Check Broadcasts in Resend: only if it isn't there as sent, clear this and send it again.",
  sent: `Sent to every Subscriber on ${localTime(sentAt)} (your time).`,
  closed:
    "This Drop's release time has passed, so it can no longer be announced.",
});

/** Posts one of Staff's actions. Resolves to an error to show, or null. */
async function post(path: string, body: { sendAt?: string } = {}) {
  const response = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (response.ok) {
    return null;
  }

  const parsed = failure.safeParse(await response.json());

  return parsed.success ? parsed.data.message : "Something went wrong.";
}

/** Where the announcement stands, or null when that can't be read. */
async function read(path: string, signal?: AbortSignal) {
  try {
    const response = await fetch(path, { credentials: "include", signal });

    return announcementData.parse(await response.json());
  } catch {
    if (signal?.aborted !== true) {
      toast.error("Couldn't load this Drop's announcement.");
    }

    return null;
  }
}

type Act = (action: string, done: string, body?: { sendAt?: string }) => void;

function SendActions({
  act,
  pending,
  releaseAt,
}: {
  act: Act;
  pending: boolean;
  releaseAt: string;
}) {
  const [sendAt, setSendAt] = useState(() =>
    inputTime(Date.parse(releaseAt) - DAY_MS)
  );

  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <div className={styles.actions}>
        <label>
          Send on (your time){" "}
          <input
            max={inputTime(Date.parse(releaseAt))}
            onChange={(event) => {
              setSendAt(event.target.value);
            }}
            type="datetime-local"
            value={sendAt}
          />
        </label>
        <Button
          buttonStyle="secondary"
          disabled={pending || sendAt === ""}
          onClick={() => {
            act("schedule", "Announcement scheduled.", {
              sendAt: new Date(sendAt).toISOString(),
            });
          }}
        >
          Schedule
        </Button>
      </div>
      <div className={styles.actions}>
        {confirming ? (
          <>
            <Button
              buttonStyle="destructive"
              disabled={pending}
              onClick={() => {
                act("send", "Announcement sent.");
              }}
            >
              Yes, email every Subscriber now
            </Button>
            <Button
              buttonStyle="secondary"
              onClick={() => {
                setConfirming(false);
              }}
            >
              Back
            </Button>
          </>
        ) : (
          <Button
            buttonStyle="secondary"
            disabled={pending}
            onClick={() => {
              setConfirming(true);
            }}
          >
            Send now
          </Button>
        )}
      </div>
    </>
  );
}

function AnnouncementPanel({ dropId }: { dropId: string }) {
  const path = `/api/drops/${dropId}/announcement`;
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      const latest = await read(path, controller.signal);

      if (!controller.signal.aborted) {
        setAnnouncement(latest);
      }
    }

    void load();

    return () => {
      controller.abort();
    };
  }, [path]);

  // Reads the status again rather than reloading, which would lose unsaved changes to the Drop
  const act: Act = (action, done, body) => {
    startTransition(async () => {
      const error = await post(`${path}/${action}`, body);

      if (error === null) {
        toast.success(done);
      } else {
        toast.error(error);
      }

      const latest = await read(path);

      startTransition(() => {
        setAnnouncement(latest);
      });
    });
  };

  if (announcement === null) {
    return null;
  }

  const { status, releaseAt } = announcement;

  const open =
    status === "none" || status === "scheduled" || status === "moved";

  return (
    <section className={styles.panel}>
      <h3>Drop Announcement</h3>
      <p>{statusTexts(announcement)[status]}</p>
      <div className={styles.actions}>
        <a href={`${path}/preview`} rel="noreferrer" target="_blank">
          Preview the email
        </a>
        <Button
          buttonStyle="secondary"
          disabled={pending}
          onClick={() => {
            act("test", "Test sent to your own address.");
          }}
        >
          Send me a test
        </Button>
        {status === "scheduled" || status === "moved" ? (
          <Button
            buttonStyle="secondary"
            disabled={pending}
            onClick={() => {
              act("cancel", "Announcement cancelled.");
            }}
          >
            Cancel announcement
          </Button>
        ) : null}
        {status === "unknown" ? (
          <Button
            buttonStyle="destructive"
            disabled={pending}
            onClick={() => {
              act("cancel", "Cleared. You can send it again.");
            }}
          >
            It wasn&apos;t sent, clear this
          </Button>
        ) : null}
      </div>
      {open ? (
        <SendActions
          act={act}
          key={status}
          pending={pending}
          releaseAt={releaseAt}
        />
      ) : null}
      <small>The email shows the Drop as last saved.</small>
    </section>
  );
}

/** Announcing a Drop to every Subscriber, on the Drop itself. */
export function DropAnnouncementField() {
  const { id, lastUpdateTime } = useDocumentInfo();

  // A Drop that was never saved has nothing to announce
  return id === undefined ? null : (
    // Starts over when the Drop is saved, which can move its release time
    <AnnouncementPanel dropId={String(id)} key={lastUpdateTime} />
  );
}
