import { createHmac } from "node:crypto";

import { DurableObject } from "cloudflare:workers";
import { z } from "zod";

import { MINUTE_MS } from "@/lib/clock";
import { newToken } from "@/lib/tokens";
import { supportDeps } from "@/modules/support/runtime.server";

import {
  ANSWERS_PER_NETWORK,
  ANSWERS_PER_VISITOR,
  DAILY,
  MAX_ANSWER,
} from "./assistant-limits";
import type { Spent } from "./assistant-limits";
import { dayOf } from "./day";

/** Who an answer is for. */
export interface Asker {
  /** The Account, or the Conversation of someone without one. */
  visitor: string;
  /** Their internet connection, if it is known. */
  network: string | null;
}

export type Reservation =
  | { id: string; left: number }
  /** Whose limit is reached: this visitor's, or that of the whole shop. */
  | { refused: "visitor" | "shop" };

interface Today extends Spent {
  day: string;
  /** Turns addresses into keys that mean nothing once the day is over. */
  salt: string;
}

/** Longer than any answer takes, so what is older never comes back to be settled. */
const ANSWER_ENDS_WITHIN_MS = 5 * MINUTE_MS;

const TODAY = "today";

const total = z.object({
  neurons: z.number().nullable(),
  searches: z.number().nullable(),
});

const answers = z.object({ answers: z.number() });

const reserved = z.object({ visitor: z.string(), network: z.string() });

/**
 * Keeps the Assistant within the plan's allowance (ADR 0010). It sets aside the most an answer can
 * cost before that starts, so several at once can't pass the limit together. Cloudflare's allowance
 * starts again at 00:00 UTC, and so does this.
 */
export class AssistantBudget extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);

    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS reservations (
        id TEXT PRIMARY KEY,
        neurons REAL NOT NULL,
        searches INTEGER NOT NULL,
        visitor TEXT NOT NULL,
        network TEXT NOT NULL,
        at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS askers (
        key TEXT PRIMARY KEY,
        answers INTEGER NOT NULL
      );
    `);
  }

  /** Sets aside what one answer can cost, if there is that much left today. */
  reserve(asker: Asker): Reservation {
    const today = this.today();

    const keyOf = (kind: string, value: string | null) =>
      value === null
        ? ""
        : createHmac("sha256", today.salt)
            .update(`${kind}:${value}`)
            .digest("base64url");

    const visitor = keyOf("visitor", asker.visitor);
    const network = keyOf("network", asker.network);

    const left = Math.min(
      ANSWERS_PER_VISITOR - this.answersFor(visitor),
      network === "" ? Infinity : ANSWERS_PER_NETWORK - this.answersFor(network)
    );

    if (left <= 0) {
      return { refused: "visitor" };
    }

    const held = total.parse(
      this.ctx.storage.sql
        .exec(
          "SELECT sum(neurons) AS neurons, sum(searches) AS searches FROM reservations"
        )
        .one()
    );

    if (
      today.neurons + (held.neurons ?? 0) + MAX_ANSWER.neurons >
        DAILY.neurons ||
      today.searches + (held.searches ?? 0) + MAX_ANSWER.searches >
        DAILY.searches
    ) {
      return { refused: "shop" };
    }

    const id = crypto.randomUUID();
    this.ctx.storage.sql.exec(
      "INSERT INTO reservations (id, neurons, searches, visitor, network, at) VALUES (?, ?, ?, ?, ?, ?)",
      id,
      MAX_ANSWER.neurons,
      MAX_ANSWER.searches,
      visitor,
      network,
      supportDeps().clock.now().getTime()
    );
    this.countAnswer(visitor, 1);
    this.countAnswer(network, 1);

    return { id, left: left - 1 };
  }

  /** Replaces what was set aside by what the answer used. One that failed doesn't count as asked. */
  settle(id: string, spent: Spent, isAnswered: boolean): void {
    const today = this.today();

    const [found] = this.ctx.storage.sql
      .exec("DELETE FROM reservations WHERE id = ? RETURNING *", id)
      .toArray();

    // Settled before
    if (found === undefined) {
      return;
    }

    this.save({
      ...today,
      neurons: today.neurons + spent.neurons,
      searches: today.searches + spent.searches,
    });

    if (!isAnswered) {
      const { network, visitor } = reserved.parse(found);
      this.countAnswer(visitor, -1);
      this.countAnswer(network, -1);
    }
  }

  private today(): Today {
    const now = supportDeps().clock.now();
    const day = dayOf(now);
    const known = this.ctx.storage.kv.get<Today>(TODAY);

    if (known?.day === day) {
      return known;
    }

    // An answer still being written may use its Neurons today
    this.ctx.storage.sql.exec(
      "DELETE FROM reservations WHERE at < ?",
      now.getTime() - ANSWER_ENDS_WITHIN_MS
    );
    this.ctx.storage.sql.exec("DELETE FROM askers");

    const today = { day, salt: newToken(), neurons: 0, searches: 0 };
    this.save(today);

    return today;
  }

  private save(today: Today): void {
    this.ctx.storage.kv.put(TODAY, today);
  }

  private answersFor(key: string): number {
    const [found] = this.ctx.storage.sql
      .exec("SELECT answers FROM askers WHERE key = ?", key)
      .toArray();

    return found === undefined ? 0 : answers.parse(found).answers;
  }

  private countAnswer(key: string, change: 1 | -1): void {
    if (key !== "") {
      this.ctx.storage.sql.exec(
        "INSERT INTO askers (key, answers) VALUES (?, max(0, ?)) ON CONFLICT (key) DO UPDATE SET answers = max(0, answers + ?)",
        key,
        change,
        change
      );
    }
  }
}
