import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import { DAY_MS } from "@/lib/clock";
import { overrideSupportDeps } from "@/modules/support/runtime.server";
import { openSupport } from "@/test/support";
import type { Support } from "@/test/support";

import {
  ANSWERS_PER_NETWORK,
  ANSWERS_PER_VISITOR,
  DAILY,
  MAX_ANSWER,
} from "./assistant-limits";
import { theBudget } from "./budget.server";

let support: Support;

const NOTHING = { neurons: 0, searches: 0 };

/** Asks for as many answers at once. */
async function ask(
  times: number,
  {
    visitor,
    network = null,
  }: { visitor?: string; network?: string | null } = {}
) {
  const outcomes = await Promise.all(
    Array.from(
      { length: times },
      async () =>
        await theBudget().reserve({
          visitor: visitor ?? crypto.randomUUID(),
          network,
        })
    )
  );

  return {
    granted: outcomes.flatMap((outcome) => ("id" in outcome ? [outcome] : [])),
    refused: outcomes.flatMap((outcome) =>
      "refused" in outcome ? [outcome.refused] : []
    ),
  };
}

const settleAll = async (
  granted: { id: string }[],
  spent = NOTHING,
  isAnswered = true
) => {
  await Promise.all(
    granted.map(async ({ id }) => {
      await theBudget().settle(id, spent, isAnswered);
    })
  );
};

describe("The Assistant's budget", () => {
  beforeEach(async () => {
    support = await openSupport();
  });

  afterEach(() => {
    overrideSupportDeps({});
  });

  it("never lets answers start that could pass the day's Neurons together", async () => {
    const { granted, refused } = await ask(100);

    expect(granted.length * MAX_ANSWER.neurons).toBeLessThanOrEqual(
      DAILY.neurons
    );
    expect((granted.length + 1) * MAX_ANSWER.neurons).toBeGreaterThan(
      DAILY.neurons
    );
    expect(new Set(refused)).toStrictEqual(new Set(["shop"]));
  });

  it("counts what an answer really used, once it is over", async () => {
    const first = await ask(100);
    await settleAll(first.granted);
    // Settled again, as after an error, it changes nothing
    await settleAll(first.granted, DAILY);

    const second = await ask(100);
    await settleAll(second.granted, MAX_ANSWER);

    const third = await ask(1);

    expect(second.granted).toHaveLength(first.granted.length);
    expect(third.refused).toStrictEqual(["shop"]);
  });

  it("stops at the day's searches too", async () => {
    const { granted } = await ask(1);
    await settleAll(granted, {
      neurons: 1,
      searches: DAILY.searches - MAX_ANSWER.searches,
    });

    const { granted: last } = await ask(1);
    const { refused } = await ask(1);

    expect(last).toHaveLength(1);
    expect(refused).toStrictEqual(["shop"]);
  });

  it("gives each visitor and each internet connection so many answers", async () => {
    const visitor = "visitor";
    const network = "203.0.113.7";

    const mine = await ask(ANSWERS_PER_VISITOR + 1, { visitor, network });
    await settleAll(mine.granted);
    const others = await ask(ANSWERS_PER_NETWORK, { network });
    await settleAll(others.granted);
    const elsewhere = await ask(1, { network: "203.0.113.8" });

    expect(mine.granted.map(({ left }) => left)).toStrictEqual(
      Array.from(
        { length: ANSWERS_PER_VISITOR },
        (_, index) => ANSWERS_PER_VISITOR - 1 - index
      )
    );
    expect(mine.refused).toStrictEqual(["visitor"]);
    expect(others.granted).toHaveLength(
      ANSWERS_PER_NETWORK - ANSWERS_PER_VISITOR
    );
    expect(elsewhere.granted).toHaveLength(1);
  });

  it("doesn't count an answer that failed against its visitor", async () => {
    const visitor = "visitor";
    const { granted } = await ask(ANSWERS_PER_VISITOR, { visitor });
    await settleAll(granted, NOTHING, false);

    const again = await ask(1, { visitor });

    expect(again.granted).toMatchObject([{ left: ANSWERS_PER_VISITOR - 1 }]);
  });

  it("starts again each day, except for answers still being written", async () => {
    const midnight = new Date(support.clock.now().getTime() + DAY_MS);
    midnight.setUTCHours(0, 0, 0, 0);
    support.clock.advance(
      midnight.getTime() - 1000 - support.clock.now().getTime()
    );
    const { granted } = await ask(100);
    await settleAll(granted.slice(1), MAX_ANSWER);

    support.clock.advance(2000);
    const next = await ask(100);

    expect(next.granted).toHaveLength(granted.length - 1);
  });
});
