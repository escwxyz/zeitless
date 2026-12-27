import { Turnstile } from "@marsidev/react-turnstile";
import type { TurnstileInstance } from "@marsidev/react-turnstile";
import { getRouteApi } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { HUMAN_CHECK_FAILED } from "./human-check";
import type { HumanCheckAction } from "./human-check";

const layout = getRouteApi("/_frontend");

/**
 * Checks with Turnstile that a visitor is human. `widget` goes in the form and stays invisible
 * unless Turnstile needs the visitor to do something. It loads only once needed, so visitors who
 * never touch the form don't load anything from Turnstile. Call `start` early, such as when an
 * input is focused, for a shorter wait on submit.
 */
export function useHumanCheck(action: HumanCheckAction) {
  const { turnstileSiteKey } = layout.useLoaderData();
  const instance = useRef<TurnstileInstance>(null);
  const [started, setStarted] = useState(false);

  const start = () => {
    setStarted(true);
  };

  /** Runs `submit` with a fresh token. Like it, resolves to an error to show, or `null`. */
  async function withToken(
    submit: (token: string) => Promise<string | null>
  ): Promise<string | null> {
    if (turnstileSiteKey === null) {
      return await submit("");
    }

    // The widget has to be on the page before it can be asked for a token
    flushSync(start);

    let token: string | undefined;

    try {
      token = await instance.current?.getResponsePromise();
    } catch (error) {
      console.error("No Turnstile token", error);
    }

    if (token === undefined) {
      return HUMAN_CHECK_FAILED;
    }

    // A token works once, so get the next one ready
    instance.current?.reset();

    return await submit(token);
  }

  const widget =
    turnstileSiteKey !== null && started ? (
      <Turnstile
        id={`human-check-${action}`}
        options={{
          action,
          appearance: "interaction-only",
          responseField: false,
          size: "flexible",
          theme: "light",
        }}
        ref={instance}
        siteKey={turnstileSiteKey}
      />
    ) : null;

  return { start, widget, withToken };
}
