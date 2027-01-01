import { AsyncLocalStorage } from "node:async_hooks";

import { env } from "cloudflare:workers";
import type { BasePayload } from "payload";

import { reportServerError } from "@/modules/system/errors/report-error.server";

import { d1DataVersions } from "./data-versions.d1";
import type { DataVersions } from "./data-versions.d1";
import type { KeptKind } from "./kept-kinds";

const MINUTE = 60_000;

/** For data that only Staff change: a safety net for changes made without Payload. */
export const AN_HOUR = 60 * MINUTE;

/** For data that also changes by itself, such as an Article whose time has come. */
export const FIVE_MINUTES = 5 * MINUTE;

interface RequestScope {
  versions?: Promise<DataVersions | null>;
}

const requestScope = new AsyncLocalStorage<RequestScope>();

/** Runs `work`, in which everything kept is checked against the database at most once. */
export const inOneRequest = <T>(work: () => T): T => requestScope.run({}, work);

async function readVersions(): Promise<DataVersions | null> {
  try {
    return await d1DataVersions(env.DATABASE).read();
  } catch (error) {
    // Everything is then read as if nothing were kept
    if (error instanceof Error) {
      reportServerError(error, "reading the data versions");
    }

    return null;
  }
}

async function currentVersions(): Promise<DataVersions | null> {
  const scope = requestScope.getStore();

  if (scope === undefined) {
    return await readVersions();
  }

  scope.versions ??= readVersions();

  return await scope.versions;
}

/** The versions of these kinds as one text, or `null` if they can't be read. */
async function versionOf(kinds: readonly KeptKind[]): Promise<string | null> {
  if (kinds.length === 0) {
    return "";
  }

  const versions = await currentVersions();

  return versions === null
    ? null
    : kinds.map((kind) => versions.get(kind)).join(".");
}

interface KeepRules {
  /** The kinds of data `read` uses. A change to one of them makes it read again. */
  of: readonly KeptKind[];
  /** The longest it is kept, in milliseconds, even if nothing seems to have changed. */
  atMost: number;
  /** How many results to keep, when `read` takes arguments. The least recently used go first. */
  entries?: number;
}

interface Entry<T> {
  version: string;
  readAt: number;
  value: T;
}

const forgetters: (() => void)[] = [];

/** For tests, which empty the database between files. */
export function forgetKeptData(): void {
  for (const forget of forgetters) {
    forget();
  }
}

/**
 * Keeps what `read` returns in the Worker's memory until Staff change the data it came from
 * (ADR 0012). Every request in this Worker gets the same value: it must not depend on who asks,
 * and nobody may change it. A failed read is not kept.
 */
export function keep<Args extends readonly unknown[], T>(
  { of, atMost, entries = 1 }: KeepRules,
  read: (payload: BasePayload, ...args: Args) => Promise<T>
) {
  const kept = new Map<string, Entry<T>>();
  // One request can't wait for another's database call, so only reads of the same one are shared
  const running = new WeakMap<RequestScope, Map<string, Promise<T>>>();

  forgetters.push(() => {
    kept.clear();
  });

  function store(key: string, entry: Entry<T>) {
    // Last in the Map is the one used most recently
    kept.delete(key);
    kept.set(key, entry);

    for (const oldest of kept.keys()) {
      if (kept.size <= entries) {
        break;
      }

      kept.delete(oldest);
    }
  }

  async function load(
    payload: BasePayload,
    key: string,
    args: Args
  ): Promise<T> {
    // Before the data, so a change in between is read once more rather than missed
    const version = await versionOf(of);

    if (version === null) {
      return await read(payload, ...args);
    }

    const entry = kept.get(key);

    if (entry?.version === version && Date.now() - entry.readAt < atMost) {
      store(key, entry);

      return entry.value;
    }

    const readAt = Date.now();
    const value = await read(payload, ...args);

    store(key, { version, readAt, value });

    return value;
  }

  async function get(
    payload: BasePayload,
    ...args: Args
  ): Promise<Readonly<T>> {
    const key = JSON.stringify(args);
    const scope = requestScope.getStore();

    if (scope === undefined) {
      return await load(payload, key, args);
    }

    const reads = running.get(scope) ?? new Map<string, Promise<T>>();
    const result = reads.get(key) ?? load(payload, key, args);

    reads.set(key, result);
    running.set(scope, reads);

    return await result;
  }

  return Object.assign(get, {
    /** Replaces a kept value that turned out to be out of date. Only for data of no kind. */
    put(value: T, ...args: Args): void {
      store(JSON.stringify(args), { version: "", readAt: Date.now(), value });
    },
  });
}
